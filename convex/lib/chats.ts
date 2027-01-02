import { subDays } from "date-fns";
import type { z } from "zod";
import { hasModel } from "#/lib/ai/features";
import { titleFrom } from "#/lib/chats";
import type { PaginationOpts } from "#/lib/lists/query";
import { withoutMentionLinks } from "#/lib/mentions";
import type { ModelChoice } from "#/lib/schemas/ai-provider";
import type {
	ListedMessage,
	ListedRun,
	OpenChat,
	sendMessageSchema,
} from "#/lib/schemas/chat";
import type { PublicUser } from "#/lib/schemas/user";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { closeOpenCalls } from "./chat_questions";
import { lastRunOf, startRun } from "./chat_runs";
import type {
	AuthedMutationCtx,
	AuthedQueryCtx,
	AuthedReader,
	FileReader,
	Reader,
	Writer,
} from "./context";
import { fail } from "./errors";
import { getFiles, saveAttachments } from "./files";
import { setChatModel } from "./members";
import { getUser } from "./users";

/** Fails the same way for an unknown chat and for one of another workspace. */
export async function requireChat(
	ctx: AuthedReader,
	workspace: Doc<"workspaces">,
	chatId: Id<"chats">,
) {
	const chat = await ctx.db.get("chats", chatId);
	if (
		chat?.workspaceId !== workspace._id ||
		(chat.purpose !== undefined && chat.createdBy !== ctx.user.id)
	) {
		fail("chat_not_found");
	}
	return chat;
}

/** The chat that was used last comes first. Leaves out chats with a purpose, such as imports. */
export async function listChats(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	paginationOpts: PaginationOpts,
) {
	const { page, isDone, continueCursor, splitCursor } = await ctx.db
		.query("chats")
		.withIndex("by_workspaceId_and_purpose_and_updatedAt", (q) =>
			q.eq("workspaceId", workspace._id).eq("purpose", undefined),
		)
		.order("desc")
		.paginate(paginationOpts);
	return {
		isDone,
		continueCursor,
		splitCursor: splitCursor ?? undefined,
		page: page.map(({ _id, title }) => ({ _id, title })),
	};
}

const listedRun = ({
	_id,
	startedAt,
	stopRequestedAt,
	finishedAt,
	error,
	summary,
}: Doc<"chatRuns">): ListedRun => ({
	_id,
	startedAt,
	stopRequestedAt,
	finishedAt,
	error,
	summary,
});

export async function getChat(
	ctx: AuthedQueryCtx,
	workspace: Doc<"workspaces">,
	chatId: Id<"chats">,
): Promise<OpenChat | null> {
	const chat = await ctx.db.get("chats", chatId);
	if (chat?.workspaceId !== workspace._id || chat.purpose !== undefined) {
		return null;
	}
	const lastRun = await lastRunOf(ctx, chat);
	return {
		_id: chat._id,
		title: chat.title,
		model: chat.model,
		creator: await getUser(ctx, chat.createdBy),
		lastRun: lastRun && listedRun(lastRun),
	};
}

const showFiles = async (ctx: FileReader, ids: Id<"files">[]) =>
	Promise.all(
		(await getFiles(ctx, ids)).map(
			async ({ _id, name = "", contentType, storageId }) => ({
				_id,
				name,
				contentType,
				url: (await ctx.storage.getUrl(storageId)) ?? undefined,
			}),
		),
	);

/** The newest first, because a chat opens at its end. */
export async function listMessages(
	ctx: AuthedQueryCtx,
	chat: Doc<"chats">,
	paginationOpts: PaginationOpts,
) {
	const { page, isDone, continueCursor, splitCursor } = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) => q.eq("chatId", chat._id))
		.order("desc")
		.paginate(paginationOpts);

	const authors = new Map<string, Promise<PublicUser>>();
	const authorOf = (id: string) => {
		const author = authors.get(id) ?? getUser(ctx, id);
		authors.set(id, author);
		return author;
	};
	const rows = page.map(
		async ({
			_id,
			_creationTime,
			position,
			message,
			runId,
			createdBy,
			fileIds,
		}): Promise<ListedMessage> => {
			const run = runId && (await ctx.db.get("chatRuns", runId));
			return {
				_id,
				position,
				message,
				sentAt: _creationTime,
				author: runId ? undefined : await authorOf(createdBy),
				run: run ? listedRun(run) : undefined,
				files: fileIds && (await showFiles(ctx, fileIds)),
			};
		},
	);
	return {
		isDone,
		continueCursor,
		splitCursor: splitCursor ?? undefined,
		page: await Promise.all(rows),
	};
}

const lastMessageOf = (ctx: Reader, chatId: Id<"chats">) =>
	ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) => q.eq("chatId", chatId))
		.order("desc")
		.first();

function requireChatModel(workspace: Doc<"workspaces">, choice: ModelChoice) {
	const models = workspace.aiFeatures?.chat?.models ?? [];
	if (!hasModel(models, choice)) fail("ai_model_not_found");
}

/** New chats of this person start with it from now on. */
export async function pickModel(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	member: Doc<"workspaceMembers">,
	model: ModelChoice,
) {
	requireChatModel(workspace, model);
	await setChatModel(ctx, member, model);
}

/** Saves a message and the answer that it waits for, which the page then has written. */
export async function sendMessage(
	ctx: AuthedMutationCtx,
	workspace: Doc<"workspaces">,
	{
		chatId: openChatId,
		text,
		files,
		model,
		timeZone,
	}: z.output<typeof sendMessageSchema>,
) {
	requireChatModel(workspace, model);
	const chat = openChatId && (await requireChat(ctx, workspace, openChatId));
	if (chat?.purpose !== undefined) fail("chat_not_found");
	const lastRun = chat && (await lastRunOf(ctx, chat));
	if (lastRun && lastRun.finishedAt === undefined) fail("chat_answer_running");
	if (chat && text) await closeOpenCalls(ctx, chat);
	const last = chat && (await lastMessageOf(ctx, chat._id));
	// It was to go on after a reply, and wrote nothing.
	const continues =
		!text && last?.runId !== lastRun?._id ? lastRun?.continues : undefined;
	// Without a text, there has to be a question that has no answer yet.
	if (!text && !continues && (!last || last.runId)) fail("chat_not_found");

	const chatId =
		chat?._id ??
		(await ctx.db.insert("chats", {
			workspaceId: workspace._id,
			title: titleFrom(withoutMentionLinks(text ?? "")),
			model,
		}));
	if (chat) await ctx.db.patch("chats", chatId, { model });
	if (text) {
		await ctx.db.insert("chatMessages", {
			chatId,
			position: last ? last.position + 1 : 0,
			timeZone,
			fileIds: files && (await saveAttachments(ctx, workspace, files)),
			message: JSON.stringify({
				id: crypto.randomUUID(),
				role: "user",
				content: text,
			}),
		});
	}
	return { chatId, runId: await startRun(ctx, chatId, model, continues) };
}

const READ_AT_ONCE = 200;

/** A part of the transcript for the AI, with who wrote a message, and when. */
export async function readTranscript(
	ctx: AuthedQueryCtx,
	chat: Doc<"chats">,
	from: number,
) {
	const messages = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) =>
			q.eq("chatId", chat._id).gte("position", from),
		)
		.take(READ_AT_ONCE);
	return {
		messages: await Promise.all(
			messages.map(
				async ({
					message,
					runId,
					createdBy,
					_creationTime,
					timeZone,
					fileIds,
				}) => ({
					message,
					files: (await getFiles(ctx, fileIds)).map(
						({ storageId, contentType, size, name }) => ({
							storageId,
							contentType,
							size,
							name,
						}),
					),
					sent: runId
						? undefined
						: {
								by: (await getUser(ctx, createdBy)).username,
								at: _creationTime,
								timeZone,
							},
				}),
			),
		),
		isDone: messages.length < READ_AT_ONCE,
	};
}

/** Writes the messages that changed, and drops those after the last one. */
export async function saveTranscript(
	ctx: Writer,
	chat: Doc<"chats">,
	{
		runId,
		changed,
		length,
	}: {
		runId: Id<"chatRuns">;
		changed: { position: number; message: string }[];
		length: number;
	},
) {
	for (const { position, message } of changed) {
		const saved = await ctx.db
			.query("chatMessages")
			.withIndex("by_chatId_and_position", (q) =>
				q.eq("chatId", chat._id).eq("position", position),
			)
			.unique();
		if (saved) await ctx.db.patch("chatMessages", saved._id, { message });
		else {
			await ctx.db.insert("chatMessages", {
				chatId: chat._id,
				position,
				runId,
				message,
			});
		}
	}
	const dropped = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) =>
			q.eq("chatId", chat._id).gte("position", length),
		)
		.take(1000);
	for (const { _id } of dropped) await ctx.db.delete("chatMessages", _id);
}

export const renameChat = (ctx: Writer, chat: Doc<"chats">, title: string) =>
	ctx.db.patch("chats", chat._id, { title });

const findMetadata = (
	ctx: Reader,
	chat: Doc<"chats">,
	namespace: string,
	key: string,
) =>
	ctx.db
		.query("chatMetadata")
		.withIndex("by_chatId_and_namespace_and_key", (q) =>
			q.eq("chatId", chat._id).eq("namespace", namespace).eq("key", key),
		)
		.unique();

export async function readMetadata(
	ctx: Reader,
	chat: Doc<"chats">,
	{ namespace, key }: { namespace: string; key: string },
) {
	return (await findMetadata(ctx, chat, namespace, key))?.value ?? null;
}

/** Without a value, it deletes the entry. */
export async function saveMetadata(
	ctx: Writer,
	chat: Doc<"chats">,
	{ namespace, key, value }: { namespace: string; key: string; value?: string },
) {
	const saved = await findMetadata(ctx, chat, namespace, key);
	if (value === undefined) {
		if (saved) await ctx.db.delete("chatMetadata", saved._id);
	} else if (saved) await ctx.db.patch("chatMetadata", saved._id, { value });
	else {
		await ctx.db.insert("chatMetadata", {
			chatId: chat._id,
			namespace,
			key,
			value,
		});
	}
}

const IMPORT_RETENTION_DAYS = 1;
const IMPORTS_TO_DELETE = 20;

/**
 * Deletes recipe imports older than a day, along with their messages, runs, pieces,
 * metadata and unused files. Files that a saved recipe took over stay untouched.
 */
export async function deleteOldImports(ctx: MutationCtx) {
	const cutoff = subDays(Date.now(), IMPORT_RETENTION_DAYS).getTime();
	const old = await ctx.db
		.query("chats")
		.withIndex("by_purpose", (q) =>
			q.eq("purpose", "recipeImport").lt("_creationTime", cutoff),
		)
		.take(IMPORTS_TO_DELETE);

	for (const chat of old) {
		const recipe = chat.recipeId
			? await ctx.db.get("recipes", chat.recipeId)
			: null;
		const keptFiles = new Set(recipe?.sourceFileIds ?? []);

		const messages = await ctx.db
			.query("chatMessages")
			.withIndex("by_chatId_and_position", (q) => q.eq("chatId", chat._id))
			.take(500);
		for (const message of messages) {
			for (const fileId of message.fileIds ?? []) {
				if (!keptFiles.has(fileId)) {
					const file = await ctx.db.get("files", fileId);
					if (file && file.removedAt === undefined) {
						await ctx.db.patch("files", fileId, { removedAt: Date.now() });
					}
				}
			}
			await ctx.db.delete("chatMessages", message._id);
		}

		const runs = await ctx.db
			.query("chatRuns")
			.withIndex("by_chatId", (q) => q.eq("chatId", chat._id))
			.take(100);
		for (const run of runs) {
			const pieces = await ctx.db
				.query("chatPieces")
				.withIndex("by_runId_and_number", (q) => q.eq("runId", run._id))
				.take(1000);
			for (const piece of pieces) await ctx.db.delete("chatPieces", piece._id);
			await ctx.db.delete("chatRuns", run._id);
		}

		const metadata = await ctx.db
			.query("chatMetadata")
			.withIndex("by_chatId_and_namespace_and_key", (q) =>
				q.eq("chatId", chat._id),
			)
			.take(100);
		for (const entry of metadata) {
			await ctx.db.delete("chatMetadata", entry._id);
		}

		await ctx.db.delete("chats", chat._id);
	}

	if (old.length === IMPORTS_TO_DELETE) {
		await ctx.scheduler.runAfter(0, internal.chats.deleteOldImports, {});
	}
}
