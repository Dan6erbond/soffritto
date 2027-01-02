import { createFileRoute, notFound } from "@tanstack/react-router";
import { OpenChat } from "#/components/chat/open-chat";
import { loadChat } from "#/hooks/use-chat";

export const Route = createFileRoute("/_authed/$workspace/chat/$id")({
	loader: async ({ context: { queryClient, workspace }, params }) => {
		const loaded = await loadChat(queryClient, workspace, params.id);
		if (!loaded) throw notFound();
		return { crumb: loaded.chat.title, loaded };
	},
	component: Chat,
});

function Chat() {
	const { loaded } = Route.useLoaderData();
	return <OpenChat key={loaded.chat._id} loaded={loaded} />;
}
