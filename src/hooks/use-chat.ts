import { convexQuery, useConvexAction } from "@convex-dev/react-query";
import { StreamProcessor, type UIMessage } from "@tanstack/ai/client";
import type { QueryClient } from "@tanstack/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { z } from "zod";
import { isSameModel } from "#/lib/ai/features";
import { parseChunks, shownMessages } from "#/lib/chats";
import { PAGE_SIZE } from "#/lib/lists/query";
import type { ModelChoice, OfferedModel } from "#/lib/schemas/ai-provider";
import type {
	ListedMessage,
	ListedRun,
	OpenChat,
	sendMessageSchema,
} from "#/lib/schemas/chat";
import type { PublicUser } from "#/lib/schemas/user";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";
import { usePaginatedList } from "./use-paginated-list";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

type Workspace = Pick<MemberWorkspace, "_id">;

export const chatModelsQuery = ({ _id }: Workspace) =>
	convexQuery(api.aiProviders.offered, { workspaceId: _id, feature: "chat" });

/** The models that everyone here may chat with. */
export const useChatModels = () =>
	useSuspenseQuery(chatModelsQuery(useWorkspace())).data;

/**
 * The model that answers next, and how to pick another one: the one of the open chat, or
 * for a new chat the one that this person picked last.
 */
export function usePickedModel(ofChat?: ModelChoice) {
	const { _id: workspaceId, chatModel } = useWorkspace();
	const models = useChatModels();
	const save = useSave(api.chats.pickModel);
	const [picked, setPicked] = useState<OfferedModel>();
	const start = ofChat ?? chatModel;
	const model =
		picked ??
		models.find((offered) => start && isSameModel(offered, start)) ??
		models.at(0);

	const pick = (offered: OfferedModel) => {
		setPicked(offered);
		const { providerId, model } = offered;
		save.mutate({ workspaceId, model: { providerId, model } });
	};
	return [model, pick] as const;
}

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
	| {
			type: "question";
			id: string;
			author: PublicUser;
			sentAt: number;
			files: ListedMessage["files"];
			message: UIMessage;
	  }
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
		const row = rowOf.get(message.id);
		if (row?.author) {
			const { author, sentAt, files } = row;
			const { id } = message;
			entries.push({ type: "question", id, author, sentAt, files, message });
		} else if (row?.run) answerOf(row.run).messages.push(message);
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
		send: async (
			message: Omit<z.input<typeof sendMessageSchema>, "timeZone">,
		) => {
			const sent = await send.mutateAsync({
				workspaceId,
				timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
				...message,
			});
			answer({ workspaceId, runId: sent.runId }).catch(() => {
				// The chat itself says what went wrong, to everyone who reads it.
			});
			return sent;
		},
	};
}
