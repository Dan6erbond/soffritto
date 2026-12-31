import {
	type ModelMessage,
	modelMessagesToUIMessages,
	type StreamChunk,
	StreamProcessor,
	type UIMessage,
} from "@tanstack/ai/client";
import { z } from "zod";
import { CHAT_TITLE_LENGTH, type ListedRun } from "./schemas/chat";
import { suggestReplySchema } from "./schemas/chat-tool";

/** One line that fits into the list of chats. */
export function titleFrom(text: string) {
	const line = text.trim().replace(/\s+/g, " ");
	if (line.length <= CHAT_TITLE_LENGTH) return line;
	return `${line.slice(0, CHAT_TITLE_LENGTH - 1).trimEnd()}…`;
}

export type RunState = "running" | "done" | "stopped" | "failed";

/** What became of an answer. */
export function runState({
	finishedAt,
	error,
	stopRequestedAt,
}: Pick<ListedRun, "finishedAt" | "error" | "stopRequestedAt">): RunState {
	if (finishedAt === undefined) return "running";
	if (error) return "failed";
	return stopRequestedAt === undefined ? "done" : "stopped";
}

/** The messages of an answer, from the pieces of it that are there so far. */
export function messagesOfChunks(chunks: Iterable<StreamChunk>): UIMessage[] {
	const processor = new StreamProcessor();
	for (const chunk of chunks) processor.processChunk(chunk);
	return processor.getMessages();
}

export const parseChunks = (chunks: string) =>
	JSON.parse(chunks) as StreamChunk[];

/** What the AI or a tool wrote as JSON. Undefined if it isn't whole, such as while it's written. */
export function parseJson(text: unknown): unknown {
	try {
		return JSON.parse(String(text));
	} catch {
		return undefined;
	}
}

/** What the AI thinks could be written next, from the messages of its answer. */
export function suggestionOf(messages: UIMessage[]) {
	const last = messages
		.at(-1)
		?.parts.filter(({ type }) => type !== "tool-result")
		.at(-1);
	if (last?.type !== "tool-call" || last.name !== "suggest_reply") return;
	return suggestReplySchema.safeParse(parseJson(last.arguments)).data?.text;
}

/** Saved messages as the interface shows them, where a tool call holds its result. */
export const shownMessages = (messages: readonly string[]): UIMessage[] =>
	modelMessagesToUIMessages(
		messages.map((message) => JSON.parse(message) as ModelMessage),
	);

const providerExecutedSchema = z.object({
	providerExecuted: z.literal(true),
});

/** Whether the provider ran a tool by itself, such as its search. It never gets a result. */
export const isRunByProvider = ({ metadata }: { metadata?: unknown }) =>
	providerExecutedSchema.safeParse(metadata).success;
