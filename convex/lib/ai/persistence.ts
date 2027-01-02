import type { ModelMessage } from "@tanstack/ai";
import {
	defineAIPersistence,
	defineMessageStore,
	defineMetadataStore,
} from "@tanstack/ai-persistence";
import type { Sent } from "#/lib/schemas/chat";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import type { WorkspaceActionCtx } from "../context";
import { sentLine } from "./context";

type TranscriptPage = {
	messages: { message: string; sent?: Sent }[];
	isDone: boolean;
};

/** Who sent a message is worked out each time, so it's never saved with it. */
const toSaved = ({ name: _name, ...message }: ModelMessage) =>
	JSON.stringify(message);

/** The stores of TanStack AI for one answer, on our tables. */
export function convexPersistence(
	ctx: Pick<WorkspaceActionCtx, "runQuery" | "runMutation" | "workspace">,
	{
		chatId,
		runId,
		withEvidence,
	}: {
		chatId: Id<"chats">;
		runId: Id<"chatRuns">;
		withEvidence?: (message: ModelMessage) => ModelMessage;
	},
) {
	const chat = { workspaceId: ctx.workspace._id, chatId };
	/** What is in the table, because the package always hands over the whole transcript. */
	let saved: string[] = [];

	const messages = defineMessageStore({
		async loadThread() {
			const loaded: ModelMessage[] = [];
			saved = [];
			let isDone = false;
			while (!isDone) {
				const page: TranscriptPage = await ctx.runQuery(
					internal.chats.readTranscript,
					{ ...chat, from: saved.length },
				);
				for (const { message, sent } of page.messages) {
					saved.push(message);
					loaded.push({
						...JSON.parse(message),
						...(sent && { name: sentLine(sent) }),
					});
				}
				isDone = page.isDone;
			}
			return loaded;
		},
		async saveThread(_threadId, transcript) {
			const next = transcript.map((message) =>
				toSaved(withEvidence?.(message) ?? message),
			);
			const changed = next
				.map((message, position) => ({ position, message }))
				.filter(({ position, message }) => saved[position] !== message);
			await ctx.runMutation(internal.chats.saveTranscript, {
				...chat,
				runId,
				changed,
				length: next.length,
			});
			saved = next;
		},
	});

	const metadata = defineMetadataStore({
		async get(namespace, key) {
			const value: string | null = await ctx.runQuery(
				internal.chats.getMetadata,
				{ ...chat, namespace, key },
			);
			return value === null ? null : JSON.parse(value);
		},
		async set(namespace, key, value) {
			await ctx.runMutation(internal.chats.saveMetadata, {
				...chat,
				namespace,
				key,
				value: JSON.stringify(value),
			});
		},
		async delete(namespace, key) {
			await ctx.runMutation(internal.chats.saveMetadata, {
				...chat,
				namespace,
				key,
			});
		},
	});

	return defineAIPersistence({ stores: { messages, metadata } });
}
