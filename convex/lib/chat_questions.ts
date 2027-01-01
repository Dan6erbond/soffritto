import type { ModelMessage, ToolCall } from "@tanstack/ai/client";
import { isRunByProvider } from "#/lib/chats";
import type { CallReply, CallState, NotRun } from "#/lib/schemas/chat";
import type { Doc, Id } from "../_generated/dataModel";
import { lastRunOf, startRun } from "./chat_runs";
import type { AuthedMutationCtx, Reader, Writer } from "./context";
import { fail } from "./errors";

/** What the AI reads instead of a result, if its tool never ran. */
const reasons: Record<NotRun, string> = {
	declined: "They said no. Nothing was changed.",
	cancelled:
		"They wrote a message instead of answering here. Nothing was changed.",
	brokeOff: "This broke off. Look up whether it was done.",
};

/** The last tool calls of a chat, and whether each still waits for a person. */
async function lastCallsOf(ctx: Reader, chat: Doc<"chats">) {
	const messages = ctx.db
		.query("chatMessages")
		.withIndex("by_chatId_and_position", (q) => q.eq("chatId", chat._id))
		.order("desc");
	const answered = new Set<string>();
	let end: number | undefined;
	for await (const { position, runId, message } of messages) {
		end ??= position + 1;
		const { role, toolCallId, toolCalls }: ModelMessage = JSON.parse(message);
		if (role === "user") break;
		if (toolCallId) answered.add(toolCallId);
		const calls = toolCalls?.filter((call) => !isRunByProvider(call));
		if (runId && calls?.length) {
			return {
				runId,
				calls,
				open: calls.filter(({ id }) => !answered.has(id)),
				end,
			};
		}
	}
	return { runId: undefined, calls: [], open: [], end: end ?? 0 };
}

/** The result of a call that no tool gave. It belongs to the answer that made the call. */
const saveResult = (
	ctx: Writer,
	chat: Doc<"chats">,
	runId: Id<"chatRuns"> | undefined,
	position: number,
	{ id: toolCallId }: ToolCall,
	result: object,
) =>
	ctx.db.insert("chatMessages", {
		chatId: chat._id,
		position,
		runId,
		message: JSON.stringify({
			id: crypto.randomUUID(),
			role: "tool",
			toolCallId,
			content: JSON.stringify(result),
		}),
	});

const isQuestion = ({ function: { name } }: ToolCall) => name === "ask_user";

export async function callStateOf(
	ctx: Reader,
	chat: Doc<"chats">,
	run: Doc<"chatRuns">,
	toolCallId: string,
): Promise<CallState | null> {
	if (run.finishedAt === undefined) return null;
	const { runId, open } = await lastCallsOf(ctx, chat);
	if (runId !== run._id || !open.some(({ id }) => id === toolCallId))
		return null;
	return run.approvedCalls?.includes(toolCallId) ? "approved" : "open";
}

/** Returns the answer that goes on, once nothing is open any more. */
export async function replyToCall(
	ctx: AuthedMutationCtx,
	chat: Doc<"chats">,
	run: Doc<"chatRuns">,
	{ toolCallId, reply }: { toolCallId: string; reply: CallReply },
) {
	const state = await callStateOf(ctx, chat, run, toolCallId);
	if (state !== "open") fail("chat_already_answered");
	const { calls, open, end } = await lastCallsOf(ctx, chat);
	const call =
		open.find(({ id }) => id === toolCallId) ?? fail("chat_not_found");
	if (isQuestion(call) !== "answer" in reply) fail("chat_not_found");

	let approvedCalls = run.approvedCalls ?? [];
	if ("answer" in reply) await saveResult(ctx, chat, run._id, end, call, reply);
	else if (reply.approved) {
		approvedCalls = [...approvedCalls, toolCallId];
		await ctx.db.patch("chatRuns", run._id, { approvedCalls });
	} else {
		await saveResult(ctx, chat, run._id, end, call, {
			notRun: "declined",
			reason: reasons.declined,
		});
	}
	const isWaiting = open.some(
		({ id }) => id !== toolCallId && !approvedCalls.includes(id),
	);
	// After nothing but a no there's nothing to do, and an answer would cost money.
	const goesOn = approvedCalls.length > 0 || calls.some(isQuestion);
	if (isWaiting || !goesOn) return null;
	return startRun(ctx, chat._id, run.model, run._id);
}

/** Who writes something else instead of answering takes the question away. */
export async function closeOpenCalls(
	ctx: AuthedMutationCtx,
	chat: Doc<"chats">,
) {
	const { runId, open, end } = await lastCallsOf(ctx, chat);
	if (!runId || open.length === 0) return;
	const run = await ctx.db.get("chatRuns", runId);
	const lastRun = await lastRunOf(ctx, chat);
	for (const [index, call] of open.entries()) {
		// Its tool may have run, although its result was never saved.
		const hasBegun =
			lastRun?.continues === runId && run?.approvedCalls?.includes(call.id);
		const why = hasBegun ? "brokeOff" : "cancelled";
		const reason = isQuestion(call)
			? "They wrote a message instead, which may be the answer."
			: reasons[why];
		await saveResult(ctx, chat, runId, end + index, call, {
			notRun: why,
			reason,
		});
	}
}
