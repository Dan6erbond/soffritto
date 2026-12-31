import {
	type AnyTextAdapter,
	chat,
	defineChatMiddleware,
	maxIterations,
} from "@tanstack/ai";
import {
	clearToolResults,
	composeStrategies,
	conversationSummarizer,
	summarizeOldest,
	withCompaction,
} from "@tanstack/ai-compaction";
import { withPersistence } from "@tanstack/ai-persistence";
import { omit } from "es-toolkit";
import { titleFrom } from "#/lib/chats";
import type { ErrorCode } from "#/lib/errors";
import { withoutMentionLinks } from "#/lib/mentions";
import type { ModelChoice } from "#/lib/schemas/ai-provider";
import type { AttachmentType } from "#/lib/schemas/file";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import type { WorkspaceActionCtx } from "../context";
import { adapterFor } from "./adapters";
import { contextBlock } from "./context";
import { serverTool } from "./convex_tool";
import { codeOfFailure } from "./failures";
import { type FileParts, readFiles, withFiles } from "./files";
import { convexPersistence } from "./persistence";
import { chatPrompt } from "./prompts/chat";
import { mentionsPrompt } from "./prompts/mentions";
import { titlePrompt } from "./prompts/title";
import { toolsPrompt, withoutToolsPrompt } from "./prompts/tools";
import { saveStream } from "./stream";
import { chatTools } from "./tools";

/** What every call that may use tools has in common. */
export const agentOptions = { agentLoopStrategy: maxIterations(20) };

/** Leaves room for the answer. */
const SHARE_OF_CONTEXT = 0.75;

/** Tells the AI who wrote what, and when. Only for the call: nothing of it is saved. */
const withSenders = defineChatMiddleware({
	name: "soffritto/senders",
	onConfig: (_ctx, { messages, providerMessages = messages }) => ({
		providerMessages: providerMessages.map((message) =>
			message.role === "user" &&
			message.name &&
			typeof message.content === "string"
				? {
						// Without the name, a second pass leaves the message alone.
						...omit(message, ["name"]),
						content: `${message.name}\n${message.content}`,
					}
				: message,
		),
	}),
});

/** Sends a summary of the older messages once a chat is too long for the model. */
function withShortening(
	adapter: AnyTextAdapter,
	contextWindow: number,
	saveSummary: (summary: string) => Promise<unknown>,
) {
	const summarize = conversationSummarizer({ adapter });
	return withCompaction({
		maxTokens: Math.floor(contextWindow * SHARE_OF_CONTEXT),
		countTokens: "usage",
		strategy: composeStrategies(
			clearToolResults({ keepRecentToolResults: 5 }),
			summarizeOldest({
				cut: "turn",
				summarize: async (messages, input) => {
					const result = await summarize(messages, input);
					await saveSummary(
						typeof result === "string" ? result : result.summary,
					);
					return result;
				},
			}),
		),
		strategyKey: "soffritto-v1",
		continueOnError: true,
	});
}

type ClaimedRun = {
	chatId: Id<"chats">;
	model: ModelChoice;
	contextWindow?: number;
	canUseTools: boolean;
	readable: AttachmentType[];
	needsTitle: boolean;
	members: string[];
};

/** Writes the answer that `sendMessage` has left open. Goes on after the page is closed. */
export async function answerChat(
	ctx: WorkspaceActionCtx,
	{ runId }: { runId: Id<"chatRuns"> },
): Promise<void> {
	const { workspace } = ctx;
	const ids = { workspaceId: workspace._id, runId };
	const run: ClaimedRun | null = await ctx.runMutation(
		internal.chatRuns.claim,
		ids,
	);
	if (!run) return;

	const settle = (error?: ErrorCode) =>
		ctx.runMutation(internal.chatRuns.settle, { ...ids, error });
	try {
		const adapter = await adapterFor(ctx, run.model);
		const abortController = new AbortController();
		let number = 0;
		const fileParts: FileParts = new Map();
		const failure = await saveStream(
			chat({
				...agentOptions,
				adapter,
				messages: [],
				threadId: run.chatId,
				runId,
				abortController,
				tools: run.canUseTools
					? chatTools.map((tool) => serverTool(ctx, runId, tool))
					: [],
				systemPrompts: [
					chatPrompt,
					run.canUseTools ? toolsPrompt : withoutToolsPrompt,
					mentionsPrompt,
					contextBlock({
						workspace: workspace.name,
						members: run.members,
					}),
				],
				middleware: [
					withPersistence(
						convexPersistence(ctx, {
							chatId: run.chatId,
							runId,
							onFiles: async (files) => {
								const read = await readFiles(ctx, files, run.readable);
								for (const [id, parts] of read) fileParts.set(id, parts);
							},
						}),
					),
					...(run.contextWindow
						? [
								withShortening(adapter, run.contextWindow, (summary) =>
									ctx.runMutation(internal.chatRuns.saveSummary, {
										...ids,
										summary,
									}),
								),
							]
						: []),
					withSenders,
					withFiles(fileParts),
				],
			}),
			abortController,
			(chunks) => {
				number += 1;
				return ctx.runMutation(internal.chatRuns.savePiece, {
					...ids,
					number,
					chunks: JSON.stringify(chunks),
				});
			},
		);
		await settle(failure);
		if (run.needsTitle && !failure) await nameChat(ctx, run.chatId, adapter);
	} catch (error) {
		// The chat has to say what went wrong, also to those who only watch.
		await settle(codeOfFailure(error));
		throw error;
	}
}

/** The first message stays the title if this fails, so nobody has to hear of it. */
async function nameChat(
	ctx: WorkspaceActionCtx,
	chatId: Id<"chats">,
	adapter: AnyTextAdapter,
) {
	const chatArgs = { workspaceId: ctx.workspace._id, chatId };
	const { messages }: { messages: { message: string }[] } = await ctx.runQuery(
		internal.chats.readTranscript,
		{ ...chatArgs, from: 0 },
	);
	const text = messages
		.map(({ message }) => JSON.parse(message).content)
		.filter((content) => typeof content === "string")
		.map(withoutMentionLinks)
		.join("\n\n")
		.slice(0, 4000);
	try {
		const named = await chat({
			adapter,
			threadId: `${chatId}:title`,
			systemPrompts: [titlePrompt],
			messages: [{ role: "user", content: text }],
			stream: false,
		});
		const title = titleFrom(named.text);
		if (title) {
			await ctx.runMutation(internal.chats.saveTitle, { ...chatArgs, title });
		}
	} catch (error) {
		console.warn("The chat got no title.", error);
	}
}
