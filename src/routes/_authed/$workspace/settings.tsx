import { createFileRoute } from "@tanstack/react-router";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/settings")({
	loader: () => ({ crumb: m.settings_title() }),
});
