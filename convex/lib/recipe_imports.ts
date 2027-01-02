import { compact } from "es-toolkit";
import type { z } from "zod";
import { hasModel, readableTypes } from "#/lib/ai/features";
import { titleFrom } from "#/lib/chats";
import type { ModelChoice } from "#/lib/schemas/ai-provider";
import type { AttachmentType } from "#/lib/schemas/file";
import type { MatchedIngredient } from "#/lib/schemas/ingredient";
import {
	type RecipeDraft,
	recipeDraftSchema,
	type retryRecipeImportSchema,
	type ShownRecipeImport,
	type startRecipeImportSchema,
} from "#/lib/schemas/recipe-draft";
import type { Doc, Id } from "../_generated/dataModel";
import { lastRunOf, startRun } from "./chat_runs";
import { readMetadata, requireChat, saveMetadata } from "./chats";
import type {
	AuthedMutationCtx,
	AuthedQueryCtx,
	AuthedReader,
	Reader,
} from "./context";
import { fail } from "./errors";
import { getFiles, saveAttachments, showFiles } from "./files";

const METADATA_NAMESPACE = "recipeImport";
const SOURCE_URL_KEY = "sourceUrl";

/** Readable attachment types for a model choice in the workspace. */
async function readableForModel(
	ctx: Reader,
	choice: ModelChoice,
): Promise<AttachmentType[]> {
	const provider = await ctx.db.get("aiProviders", choice.providerId);
	const model = provider?.models.find(({ id }) => id === choice.model);
	return provider && model ? readableTypes(provider.type, model) : [];
}

/** Picks a configured recipe-import model that can read every attached file type. */
async function resolveImportModel(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	requested: ModelChoice | undefined,
	fileTypes: readonly AttachmentType[],
): Promise<ModelChoice> {
	const models = workspace.aiFeatures?.recipeImport?.models ?? [];
	if (models.length === 0) fail("ai_model_not_found");

	const canReadAll = async (choice: ModelChoice) => {
		if (fileTypes.length === 0) return true;
		const readable = await readableForModel(ctx, choice);
		return fileTypes.every((type) => readable.includes(type));
	};

	if (requested) {
		if (!hasModel(models, requested) || !(await canReadAll(requested))) {
			fail("ai_model_not_found");
		}
		return requested;
	}
	for (const candidate of models) {
		if (await canReadAll(candidate)) return candidate;
	}
	fail("ai_model_not_found");
}

/** Creates a private recipe-import chat with the source text/files and starts its first run. */
export async function startRecipeImport(
	ctx: AuthedMutationCtx,
	workspace: Doc<"workspaces">,
	{ text, files, sourceUrl, model }: z.output<typeof startRecipeImportSchema>,
) {
	const fileIds =
		files && files.length > 0
			? await saveAttachments(ctx, workspace, files)
			: undefined;
	const savedFiles = fileIds ? await getFiles(ctx, fileIds) : [];
	const fileTypes = savedFiles.map(({ contentType }) => contentType);
	const chosen = await resolveImportModel(ctx, workspace, model, fileTypes);

	const fallbackTitle = files?.[0]?.name ?? sourceUrl ?? "Recipe import";
	const chatId = await ctx.db.insert("chats", {
		workspaceId: workspace._id,
		purpose: "recipeImport",
		title: titleFrom(text || fallbackTitle),
		model: chosen,
	});
	if (sourceUrl) {
		const chat = await ctx.db.get("chats", chatId);
		if (chat) {
			await saveMetadata(ctx, chat, {
				namespace: METADATA_NAMESPACE,
				key: SOURCE_URL_KEY,
				value: sourceUrl,
			});
		}
	}
	await ctx.db.insert("chatMessages", {
		chatId,
		position: 0,
		fileIds,
		message: JSON.stringify({
			id: crypto.randomUUID(),
			role: "user",
			content: text || "Extract the recipe from the attached files.",
		}),
	});
	return { importId: chatId, runId: await startRun(ctx, chatId, chosen) };
}

/** Runs an existing recipe import again, optionally with a different model. */
export async function retryRecipeImport(
	ctx: AuthedMutationCtx,
	workspace: Doc<"workspaces">,
	{ importId, model }: z.output<typeof retryRecipeImportSchema>,
) {
	const chat = await requireChat(ctx, workspace, importId);
	if (chat.purpose !== "recipeImport") fail("chat_not_found");
	const lastRun = await lastRunOf(ctx, chat);
	if (lastRun && lastRun.finishedAt === undefined) fail("chat_answer_running");

	const first = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) =>
			q.eq("chatId", chat._id).eq("position", 0),
		)
		.unique();
	const savedFiles = await getFiles(ctx, first?.fileIds);
	const fileTypes = savedFiles.map(({ contentType }) => contentType);
	const chosen = await resolveImportModel(
		ctx,
		workspace,
		model ?? chat.model,
		fileTypes,
	);

	// Clear prior assistant/tool messages so the retry starts fresh from the original input.
	const prior = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) =>
			q.eq("chatId", chat._id).gt("position", 0),
		)
		.take(500);
	for (const { _id } of prior) await ctx.db.delete("chatMessages", _id);

	await ctx.db.patch("chats", chat._id, { model: chosen });
	return { importId: chat._id, runId: await startRun(ctx, chat._id, chosen) };
}

/** Extracts the raw structured object or text from the last assistant message of a run. */
function extractFromMessages(messages: Doc<"chatMessages">[]): {
	rawObject?: unknown;
	rawText?: string;
} {
	for (const row of [...messages].reverse()) {
		if (!row.runId) continue;
		const parsed = JSON.parse(row.message) as {
			role?: string;
			content?: unknown;
			structuredOutput?: { data?: unknown; raw?: string };
		};
		if (parsed.role !== "assistant") continue;
		if (parsed.structuredOutput?.data !== undefined) {
			return {
				rawObject: parsed.structuredOutput.data,
				rawText:
					parsed.structuredOutput.raw ??
					(typeof parsed.content === "string" ? parsed.content : undefined),
			};
		}
		if (typeof parsed.content === "string" && parsed.content.trim()) {
			try {
				return {
					rawObject: JSON.parse(parsed.content),
					rawText: parsed.content,
				};
			} catch {
				return { rawText: parsed.content };
			}
		}
	}
	return {};
}

/** Drops any `ingredientId` that does not belong to `workspace` and returns the valid ones. */
async function sanitizeDraftIngredients(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	draft: RecipeDraft,
): Promise<{ draft: RecipeDraft; ingredients: MatchedIngredient[] }> {
	const matched = new Map<Id<"ingredients">, MatchedIngredient>();
	const lines = await Promise.all(
		draft.lines.map(async (line) => {
			if (!line.ingredientId) return line;
			const normalized = ctx.db.normalizeId("ingredients", line.ingredientId);
			const doc = normalized && (await ctx.db.get("ingredients", normalized));
			if (!doc || doc.workspaceId !== workspace._id) {
				const { ingredientId: _dropped, ...rest } = line;
				return rest;
			}
			matched.set(doc._id, {
				_id: doc._id,
				name: doc.name,
				gramsPerMl: doc.gramsPerMl,
				measures: doc.measures,
			});
			return { ...line, ingredientId: doc._id };
		}),
	);
	return {
		draft: { ...draft, lines },
		ingredients: [...matched.values()],
	};
}

/** Reads an import for its owner. Returns null if unknown or owned by someone else. */
export async function getRecipeImport(
	ctx: AuthedQueryCtx,
	workspace: Doc<"workspaces">,
	importId: Id<"chats">,
): Promise<ShownRecipeImport | null> {
	const chat = await ctx.db.get("chats", importId);
	if (
		!chat ||
		chat.workspaceId !== workspace._id ||
		chat.purpose !== "recipeImport" ||
		chat.createdBy !== ctx.user.id
	) {
		return null;
	}
	const messages = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) => q.eq("chatId", chat._id))
		.take(200);
	const first = messages.find(({ position }) => position === 0);
	const files = await showFiles(ctx, first?.fileIds);
	const sourceUrl =
		(await readMetadata(ctx, chat, {
			namespace: METADATA_NAMESPACE,
			key: SOURCE_URL_KEY,
		})) ?? undefined;
	const lastRun = await lastRunOf(ctx, chat);

	let draft: RecipeDraft | undefined;
	let partialText: string | undefined;
	let ingredients: MatchedIngredient[] = [];
	if (lastRun?.finishedAt !== undefined) {
		const { rawObject, rawText } = extractFromMessages(messages);
		const parsed = rawObject
			? recipeDraftSchema.safeParse(rawObject).data
			: undefined;
		if (parsed) {
			const withSource =
				sourceUrl && !parsed.source?.url
					? { ...parsed, source: { ...parsed.source, url: sourceUrl } }
					: parsed;
			const sanitized = await sanitizeDraftIngredients(
				ctx,
				workspace,
				withSource,
			);
			draft = sanitized.draft;
			ingredients = sanitized.ingredients;
		} else if (rawText) {
			partialText = rawText;
		}
	}

	return {
		_id: chat._id,
		title: draft?.title ?? chat.title,
		model: chat.model,
		recipeId: chat.recipeId,
		sourceUrl,
		files,
		lastRun: lastRun && {
			_id: lastRun._id,
			startedAt: lastRun.startedAt,
			stopRequestedAt: lastRun.stopRequestedAt,
			finishedAt: lastRun.finishedAt,
			error: lastRun.error,
			summary: lastRun.summary,
		},
		draft,
		partialText,
		ingredients,
	};
}

/** Returns the file ids attached to someone's own recipe import, for `recipes.create`. */
export async function importSourceFileIds(
	ctx: AuthedReader,
	workspace: Doc<"workspaces">,
	importId: Id<"chats">,
) {
	const chat = await requireChat(ctx, workspace, importId);
	if (chat.purpose !== "recipeImport") fail("chat_not_found");
	const first = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) =>
			q.eq("chatId", chat._id).eq("position", 0),
		)
		.unique();
	const provider = await ctx.db.get("aiProviders", chat.model.providerId);
	return {
		chat,
		fileIds: compact(first?.fileIds ?? []),
		createdWith: {
			provider: provider?.type ?? "",
			model: chat.model.model,
		},
	};
}
