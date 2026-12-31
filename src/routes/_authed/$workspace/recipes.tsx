import { createFileRoute } from "@tanstack/react-router";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/recipes")({
	loader: () => ({ crumb: m.recipes_title() }),
});
