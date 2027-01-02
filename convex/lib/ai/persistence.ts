import type { ModelMessage } from "@tanstack/ai";
import {
	defineAIPersistence,
	defineMessageStore,
	defineMetadataStore,
} from "@tanstack/ai-persistence";
import { mentionsIn } from "#/lib/mentions";
import type { Sent } from "#/lib/schemas/chat";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import type { WorkspaceActionCtx } from "../context";
import { sentLine } from "./context";
import type { SentFile } from "./files";

type TranscriptPage = {
	messages: { message: string; sent?: Sent; files: SentFile[] }[];
	isDone: boolean;
};

/** What the AI reads before a message is worked out each time, so it's never saved with it. */
const toSaved = ({ name: _name, ...message }: ModelMessage) =>
	JSON.stringify(message);

/** The stores of TanStack AI for one answer, on our tables. */
export function convexPersistence(
	ctx: Pick<WorkspaceActionCtx, "runQuery" | "runMutation" | "workspace">,
	{
		chatId,
		runId,
		onFiles,
		withEvidence,
	}: {
		chatId: Id<"chats">;
		runId: Id<"chatRuns">;
		/** Gets what was attached to the messages, which isn't part of them. */
		onFiles?: (files: { id: string; files: SentFile[] }[]) => Promise<void>;
		withEvidence?: (message: ModelMessage) => ModelMessage;
	},
) {
	const chat = { workspaceId: ctx.workspace._id, chatId };
	/** What is in the table, because the package always hands over the whole transcript. */
	let saved: string[] = [];

	/** Saves the AI from looking up what the last question mentions. */
	async function describeMentions(loaded: ModelMessage[]) {
		const asked = [...loaded].reverse().find(({ role }) => role === "user");
		if (typeof asked?.content !== "string") return;
		if (mentionsIn(asked.content).length === 0) return;
		const facts: string = await ctx.runQuery(internal.mentions.describe, {
			workspaceId: chat.workspaceId,
			text: asked.content,
		});
		asked.name = [asked.name, facts].filter(Boolean).join("\n");
	}

	const messages = defineMessageStore({
		async loadThread() {
			const loaded: ModelMessage[] = [];
			const attached: { id: string; files: SentFile[] }[] = [];
			saved = [];
			let isDone = false;
			while (!isDone) {
				const page: TranscriptPage = await ctx.runQuery(
					internal.chats.readTranscript,
					{ ...chat, from: saved.length },
				);
				for (const { message, sent, files } of page.messages) {
					saved.push(message);
					if (files.length > 0) {
						attached.push({ id: JSON.parse(message).id, files });
					}
					loaded.push({
						...JSON.parse(message),
						...(sent && { name: sentLine(sent) }),
					});
				}
				isDone = page.isDone;
			}
			await describeMentions(loaded);
			if (attached.length > 0) await onFiles?.(attached);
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
