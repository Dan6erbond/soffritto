import { createFileRoute, Outlet } from "@tanstack/react-router";
import { NoChatModel } from "#/components/chat/no-chat-model";
import { chatModelsQuery, useChatModels } from "#/hooks/use-chat";
import { membersQuery } from "#/hooks/use-members";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/chat")({
	loader: async ({ context: { queryClient, workspace } }) => {
		await Promise.all([
			queryClient.ensureQueryData(chatModelsQuery(workspace)),
			queryClient.ensureQueryData(membersQuery(workspace)),
		]);
		return { crumb: m.chat_title() };
	},
	component: Chat,
});

function Chat() {
	return useChatModels().length === 0 ? <NoChatModel /> : <Outlet />;
}
