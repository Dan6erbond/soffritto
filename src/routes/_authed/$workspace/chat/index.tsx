import { createFileRoute } from "@tanstack/react-router";
import { NewChat } from "#/components/chat/new-chat";

export const Route = createFileRoute("/_authed/$workspace/chat/")({
	component: NewChat,
});
