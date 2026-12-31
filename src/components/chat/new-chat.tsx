import { useNavigate } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { useChatModels, useSendMessage } from "#/hooks/use-chat";
import { useWorkspace } from "#/hooks/use-workspace";
import { chatLink } from "#/lib/links";
import type { OfferedModel } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { ChatColumn, ChatPage } from "./chat-page";
import { MessageBox } from "./message-box";

const suggestions = [
	m.chat_suggestion_dinner,
	m.chat_suggestion_leftovers,
	m.chat_suggestion_replace,
];

/** The first message opens the chat, which gets its address then. */
export function NewChat() {
	const workspace = useWorkspace();
	const navigate = useNavigate();
	const { send, isSending } = useSendMessage();
	const models = useChatModels();
	const [picked, setPicked] = useState<OfferedModel>();
	const model =
		picked ?? models.find(({ isDefault }) => isDefault) ?? models[0];

	async function start(text: string) {
		const { providerId, model: name } = model;
		const sent = await send({ text, model: { providerId, model: name } });
		await navigate(chatLink(workspace, { _id: sent.chatId }));
	}

	return (
		<ChatPage>
			<div className="flex min-h-0 flex-1 overflow-y-auto">
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<MessageCircle />
						</EmptyMedia>
						<EmptyTitle>
							<h1>{m.chat_new_title()}</h1>
						</EmptyTitle>
						<EmptyDescription>{m.chat_new_hint()}</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						{suggestions.map((suggestion) => (
							<Button
								key={suggestion()}
								variant="outline"
								className="h-auto max-w-full py-2 whitespace-normal"
								disabled={isSending}
								onClick={() => start(suggestion())}
							>
								{suggestion()}
							</Button>
						))}
					</EmptyContent>
				</Empty>
			</div>
			<div className="pb-3">
				<ChatColumn>
					<MessageBox
						model={model}
						onModelChange={setPicked}
						onSend={start}
						isSending={isSending}
					/>
				</ChatColumn>
			</div>
		</ChatPage>
	);
}
