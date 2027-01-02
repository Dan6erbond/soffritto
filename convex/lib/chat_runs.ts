import {
	type ModelMessage,
	type StreamChunk,
	uiMessageToModelMessages,
} from "@tanstack/ai/client";
import { omit } from "es-toolkit";
import { readableTypes } from "#/lib/ai/features";
import { isRunByProvider, messagesOfChunks, parseChunks } from "#/lib/chats";
import type { ErrorCode } from "#/lib/errors";
import type { ModelChoice } from "#/lib/schemas/ai-provider";
import type { ListedPiece } from "#/lib/schemas/chat";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type {
	AuthedMutationCtx,
	AuthedReader,
	Reader,
	Writer,
} from "./context";
import { fail } from "./errors";
import { listMembers } from "./members";

/** An action that is alive writes a piece much more often, even while the AI is silent. */
const SILENCE_MS = 30_000;
const PIECES_AT_ONCE = 100;
const PIECES_TO_DELETE = 1000;

type SchedulingWriter = Writer & Pick<MutationCtx, "scheduler">;

export const lastRunOf = (ctx: Reader, { _id }: Pick<Doc<"chats">, "_id">) =>
	ctx.db
		.query("chatRuns")
		.withIndex("by_chatId", (q) => q.eq("chatId", _id))
		.order("desc")
		.first()
		.then((run) => run ?? undefined);

/** Fails the same way for an unknown answer and for one of another workspace. */
export async function requireRun(
	ctx: AuthedReader,
	workspace: Doc<"workspaces">,
	runId: Id<"chatRuns">,
) {
	const run = await ctx.db.get("chatRuns", runId);
	const chat = run && (await ctx.db.get("chats", run.chatId));
	if (
		!run ||
		chat?.workspaceId !== workspace._id ||
		(chat.purpose !== undefined && chat.createdBy !== ctx.user.id)
	) {
		fail("chat_not_found");
	}
	return { run, chat };
}

const isFirstRun = async (ctx: Reader, { _id }: Doc<"chats">) =>
	(
		await ctx.db
			.query("chatRuns")
			.withIndex("by_chatId", (q) => q.eq("chatId", _id))
			.take(2)
	).length === 1;

const lastPieceOf = (ctx: Reader, runId: Id<"chatRuns">) =>
	ctx.db
		.query("chatPieces")
		.withIndex("by_runId_and_number", (q) => q.eq("runId", runId))
		.order("desc")
		.first();

/** Convex doesn't repeat an action that breaks off, so something has to notice. */
const checkLater = (
	{ scheduler }: Pick<MutationCtx, "scheduler">,
	runId: Id<"chatRuns">,
	startedBy: string,
) =>
	scheduler.runAfter(SILENCE_MS, internal.chatRuns.checkAlive, {
		startedBy,
		runId,
	});

export async function startRun(
	ctx: AuthedMutationCtx,
	chatId: Id<"chats">,
	model: ModelChoice,
	continues?: Id<"chatRuns">,
) {
	const runId = await ctx.db.insert("chatRuns", { chatId, model, continues });
	await checkLater(ctx, runId, ctx.user.id);
	return runId;
}

/** Hands an answer to the action that writes it. Only one can have it. */
export async function claimRun(
	ctx: AuthedMutationCtx,
	workspace: Doc<"workspaces">,
	runId: Id<"chatRuns">,
) {
	const { run, chat } = await requireRun(ctx, workspace, runId);
	// It has the rights of whoever calls it, so it can't answer for someone else.
	if (run.createdBy !== ctx.user.id) fail("not_allowed");
	if (run.startedAt !== undefined || run.finishedAt !== undefined) return null;
	await ctx.db.patch("chatRuns", run._id, { startedAt: Date.now() });
	const provider = await ctx.db.get("aiProviders", run.model.providerId);
	const model = provider?.models.find(({ id }) => id === run.model.model);
	const asked = run.continues && (await ctx.db.get("chatRuns", run.continues));
	return {
		chatId: chat._id,
		model: run.model,
		contextWindow: model?.contextWindow,
		provider: provider?.type,
		canUseTools: !!model?.abilities.includes("tools"),
		readable: provider && model ? readableTypes(provider.type, model) : [],
		canSearch: !!model?.abilities.includes("search"),
		approvedCalls: asked?.approvedCalls ?? [],
		needsTitle: await isFirstRun(ctx, chat),
		members: (await listMembers(ctx, workspace)).map(
			({ username }) => username,
		),
	};
}

export function listPieces(
	ctx: Reader,
	run: Doc<"chatRuns">,
	after: number,
): Promise<ListedPiece[]> {
	return ctx.db
		.query("chatPieces")
		.withIndex("by_runId_and_number", (q) =>
			q.eq("runId", run._id).gt("number", after),
		)
		.take(PIECES_AT_ONCE)
		.then((pieces) => pieces.map(({ number, chunks }) => ({ number, chunks })));
}

/** Returns whether the action should go on. */
export async function savePiece(
	ctx: Writer,
	run: Doc<"chatRuns">,
	piece: ListedPiece,
) {
	if (run.finishedAt !== undefined) return false;
	await ctx.db.insert("chatPieces", { runId: run._id, ...piece });
	return run.stopRequestedAt === undefined;
}

export async function requestStop(ctx: Writer, run: Doc<"chatRuns">) {
	if (run.finishedAt !== undefined || run.stopRequestedAt !== undefined) return;
	await ctx.db.patch("chatRuns", run._id, { stopRequestedAt: Date.now() });
}

async function chunksOf(ctx: Reader, runId: Id<"chatRuns">) {
	const pieces = ctx.db
		.query("chatPieces")
		.withIndex("by_runId_and_number", (q) => q.eq("runId", runId));
	const chunks: StreamChunk[] = [];
	for await (const piece of pieces) chunks.push(...parseChunks(piece.chunks));
	return chunks;
}

/** Leaves out calls of tools that never got a result, because no AI accepts those. */
function withoutOpenCalls(messages: ModelMessage[]) {
	const answered = new Set(messages.map(({ toolCallId }) => toolCallId));
	return messages
		.map((message): ModelMessage => {
			const calls = message.toolCalls?.filter(
				(call) => answered.has(call.id) || isRunByProvider(call),
			);
			return calls?.length
				? { ...message, toolCalls: calls }
				: omit(message, ["toolCalls"]);
		})
		.filter(({ content, toolCalls }) => content?.length || toolCalls);
}

/** Keeps what is there of an answer. A whole one has been saved already. */
async function savePartialAnswer(ctx: Writer, run: Doc<"chatRuns">) {
	const messages = withoutOpenCalls(
		messagesOfChunks(await chunksOf(ctx, run._id)).flatMap((message) =>
			uiMessageToModelMessages(message),
		),
	);
	const last = await ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) => q.eq("chatId", run.chatId))
		.order("desc")
		.first();
	const next = last ? last.position + 1 : 0;
	for (const [index, message] of messages.entries()) {
		await ctx.db.insert("chatMessages", {
			chatId: run.chatId,
			position: next + index,
			runId: run._id,
			message: JSON.stringify(message),
		});
	}
}

/**
 * Ends an answer, however it went. What it said, its state and its pieces change at once,
 * so nobody sees the text disappear in between.
 */
export async function settleRun(
	ctx: SchedulingWriter,
	run: Doc<"chatRuns">,
	error?: ErrorCode,
) {
	if (run.finishedAt !== undefined) return;
	const saved = await ctx.db
		.query("chatMessages")
		.withIndex("by_runId", (q) => q.eq("runId", run._id))
		.first();
	if (!saved) await savePartialAnswer(ctx, run);
	await ctx.db.patch("chatRuns", run._id, {
		finishedAt: Date.now(),
		error: saved || run.stopRequestedAt !== undefined ? undefined : error,
	});
	await deletePieces(ctx, run._id);
}

export async function deletePieces(
	ctx: SchedulingWriter,
	runId: Id<"chatRuns">,
) {
	const run = await ctx.db.get("chatRuns", runId);
	if (!run) return;
	const pieces = await ctx.db
		.query("chatPieces")
		.withIndex("by_runId_and_number", (q) => q.eq("runId", runId))
		.take(PIECES_TO_DELETE);
	for (const { _id } of pieces) await ctx.db.delete("chatPieces", _id);
	if (pieces.length < PIECES_TO_DELETE) return;
	await ctx.scheduler.runAfter(0, internal.chatRuns.deleteMorePieces, {
		startedBy: run.createdBy,
		runId,
	});
}

/** Ends an answer whose action has broken off, or never began. */
export async function checkRun(ctx: SchedulingWriter, runId: Id<"chatRuns">) {
	const run = await ctx.db.get("chatRuns", runId);
	if (!run || run.finishedAt !== undefined) return;
	const piece = await lastPieceOf(ctx, runId);
	const lastSign = piece?._creationTime ?? run.startedAt ?? run._creationTime;
	if (Date.now() - lastSign < SILENCE_MS) {
		await checkLater(ctx, runId, run.createdBy);
	} else await settleRun(ctx, run, "ai_answer_interrupted");
}

export const saveSummary = (
	ctx: Writer,
	run: Doc<"chatRuns">,
	summary: string,
) => ctx.db.patch("chatRuns", run._id, { summary });
