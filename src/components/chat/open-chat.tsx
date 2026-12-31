import { Link, useRouter } from "@tanstack/react-router";
import { SquarePen } from "lucide-react";
import { useEffect, useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { LoadMore } from "#/components/lists/list-view";
import { buttonVariants } from "#/components/ui/button";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerProvider,
	MessageScrollerViewport,
} from "#/components/ui/message-scroller";
import { UserBadge } from "#/components/user-badge";
import {
	type loadChat,
	useChat,
	useChatModels,
	useSendMessage,
} from "#/hooks/use-chat";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { isSameModel } from "#/lib/ai/features";
import { runState, suggestionOf } from "#/lib/chats";
import { chatLink } from "#/lib/links";
import type { OfferedModel } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { ChatMessages } from "./chat-messages";
import { ChatColumn, ChatPage } from "./chat-page";
import { MessageBox } from "./message-box";

type OpenChatProps = {
	loaded: NonNullable<Awaited<ReturnType<typeof loadChat>>>;
};

/** Give it the id of the chat as `key`. */
export function OpenChat({ loaded }: OpenChatProps) {
	const workspace = useWorkspace();
	const workspaceId = workspace._id;
	const { chat, entries, list } = useChat(loaded);
	const router = useRouter();
	useEffect(() => {
		// The breadcrumbs and the browser tab take the title from the loader.
		if (chat.title !== loaded.chat.title) router.invalidate();
	}, [router, chat.title, loaded.chat.title]);

	const { send, isSending } = useSendMessage();
	const stop = useSave(api.chatRuns.stop);

	const models = useChatModels();
	const [picked, setPicked] = useState<OfferedModel>();
	const model =
		picked ??
		models.find((offered) => isSameModel(offered, chat.model)) ??
		models.at(0);

	const run = chat.lastRun;
	const isRunning = run !== undefined && runState(run) === "running";
	const last = entries.at(-1);
	const suggestion =
		last?.type === "answer" && !isRunning
			? suggestionOf(last.messages)
			: undefined;
	const sendText = (text?: string) =>
		model &&
		send({
			chatId: chat._id,
			text,
			model: { providerId: model.providerId, model: model.model },
		});

	return (
		<ChatPage>
			<ChatColumn>
				<div className="flex items-center gap-2 py-3">
					<h1 className="min-w-0 flex-1 truncate font-medium">{chat.title}</h1>
					<UserBadge
						user={chat.creator}
						label={m.chat_started_by({ username: chat.creator.username })}
					/>
					<IconTooltip label={m.chat_new()}>
						<Link
							{...chatLink(workspace)}
							className={buttonVariants({ variant: "ghost", size: "icon" })}
						>
							<SquarePen />
						</Link>
					</IconTooltip>
				</div>
			</ChatColumn>
			<MessageScrollerProvider autoScroll defaultScrollPosition="end">
				<MessageScroller className="flex-1">
					{/* It ends under the edge of the box, whose blur replaces the fade. */}
					<MessageScrollerViewport className="flex-1 scroll-fade-none scrollbar-gutter-both">
						{/* Not among the messages, which keep their place when older ones come before them. */}
						{!list.isDone && <LoadMore list={list} />}
						<MessageScrollerContent
							aria-label={m.chat_messages()}
							aria-busy={isRunning}
							className="mx-auto w-full max-w-3xl px-4 pt-4 pb-10 md:px-6"
						>
							<ChatMessages entries={entries} onRetry={sendText} />
						</MessageScrollerContent>
					</MessageScrollerViewport>
					<div className="z-10 -mt-6 pb-3">
						<ChatColumn>
							<div className="relative">
								<MessageScrollerButton className="data-[direction=end]:bottom-full data-[direction=end]:mb-3" />
								{model && (
									<MessageBox
										model={model}
										onModelChange={setPicked}
										onSend={async (text) => sendText(text)}
										isSending={isSending}
										suggestion={suggestion}
										onStop={
											isRunning
												? () => stop.mutate({ workspaceId, runId: run._id })
												: undefined
										}
									/>
								)}
							</div>
						</ChatColumn>
					</div>
				</MessageScroller>
			</MessageScrollerProvider>
		</ChatPage>
	);
}
