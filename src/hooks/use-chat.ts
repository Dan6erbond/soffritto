import { convexQuery, useConvexAction } from "@convex-dev/react-query";
import { StreamProcessor, type UIMessage } from "@tanstack/ai/client";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { z } from "zod";
import { parseChunks, shownMessages } from "#/lib/chats";
import { PAGE_SIZE } from "#/lib/lists/query";
import type {
	ListedMessage,
	ListedRun,
	OpenChat,
	sendMessageSchema,
} from "#/lib/schemas/chat";
import type { PublicUser } from "#/lib/schemas/user";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";
import { usePaginatedList } from "./use-paginated-list";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

type Workspace = Pick<MemberWorkspace, "_id">;

export const chatModelsQuery = ({ _id }: Workspace) =>
	convexQuery(api.aiProviders.offered, { workspaceId: _id, task: "chat" });

/** The models that everyone here may chat with. */
export const useChatModels = () =>
	useSuspenseQuery(chatModelsQuery(useWorkspace())).data;

/** What the page of a chat can't do without. Null if there is no such chat. */
export async function loadChat(
	queryClient: QueryClient,
	{ _id: workspaceId }: Workspace,
	id: string,
) {
	const args = { workspaceId, chatId: id as Id<"chats"> };
	const chat = await queryClient.fetchQuery(convexQuery(api.chats.get, args));
	if (!chat) return null;
	const firstPage = await queryClient.fetchQuery(
		convexQuery(api.chats.messages, {
			...args,
			paginationOpts: { numItems: PAGE_SIZE, cursor: null },
		}),
	);
	return { chat, firstPage };
}
type LoadedChat = NonNullable<Awaited<ReturnType<typeof loadChat>>>;

/** A question of a person, or an answer of the AI, which can have several messages. */
export type ChatEntry =
	| { type: "question"; id: string; author: PublicUser; message: UIMessage }
	| { type: "answer"; id: string; run: ListedRun; messages: UIMessage[] };

/**
 * An open chat, live. An answer is one entry from its start to its end, so that the page
 * doesn't jump when its saved text takes the place of what was streamed.
 */
export function useChat({ chat: loaded, firstPage }: LoadedChat) {
	const { _id: workspaceId } = useWorkspace();
	const args = { workspaceId, chatId: loaded._id };
	const chat: OpenChat = useQuery(api.chats.get, args) ?? loaded;
	const { rows, ...list } = usePaginatedList(api.chats.messages, {
		args,
		scope: loaded._id,
		firstPage,
	});
	const entries = useMemo(
		() => entriesOf([...rows].reverse(), chat.lastRun),
		[rows, chat.lastRun],
	);
	return { chat, entries, list };
}

function entriesOf(rows: ListedMessage[], lastRun?: ListedRun) {
	const rowOf = new Map(
		rows.map((row) => [JSON.parse(row.message).id as string, row]),
	);
	const entries: ChatEntry[] = [];
	const answerOf = (run: ListedRun) => {
		const last = entries.at(-1);
		if (last?.type === "answer" && last.run._id === run._id) return last;
		const answer = { type: "answer" as const, id: run._id, run, messages: [] };
		entries.push(answer);
		return answer as Extract<ChatEntry, { type: "answer" }>;
	};
	for (const message of shownMessages(rows.map((row) => row.message))) {
		const { author, run } = rowOf.get(message.id) ?? {};
		if (author)
			entries.push({ type: "question", id: message.id, author, message });
		else if (run) answerOf(run).messages.push(message);
	}
	if (lastRun) answerOf(lastRun).run = lastRun;
	return entries;
}

/** What has been written so far of an answer that isn't finished. */
export function useRunningAnswer({ _id: runId }: Pick<ListedRun, "_id">) {
	const { _id: workspaceId } = useWorkspace();
	const [processor] = useState(() => new StreamProcessor());
	const [messages, setMessages] = useState<UIMessage[]>([]);
	const [after, setAfter] = useState(0);
	const processed = useRef(0);
	const pieces = useQuery(api.chatRuns.pieces, { workspaceId, runId, after });

	useEffect(() => {
		for (const { number, chunks } of pieces ?? []) {
			if (number <= processed.current) continue;
			for (const chunk of parseChunks(chunks)) processor.processChunk(chunk);
			processed.current = number;
		}
		setMessages([...processor.getMessages()]);
		setAfter(processed.current);
	}, [pieces, processor]);

	return messages;
}

/** Sends a message and has it answered, which goes on when the page is closed. */
export function useSendMessage() {
	const { _id: workspaceId } = useWorkspace();
	const send = useSave(api.chats.send);
	const answer = useConvexAction(api.chatAnswers.write);

	return {
		isSending: send.isPending,
		send: async (message: z.input<typeof sendMessageSchema>) => {
			const sent = await send.mutateAsync({ workspaceId, ...message });
			const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
			answer({
				workspaceId,
				runId: sent.runId,
				language: getLocale(),
				timeZone,
			}).catch(() => {
				// The chat itself says what went wrong, to everyone who reads it.
			});
			return sent;
		},
	};
}
