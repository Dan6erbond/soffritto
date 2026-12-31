import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { workspaceLink } from "#/lib/links";
import { needsOnboarding } from "#/lib/onboarding";

export const Route = createFileRoute("/_authed/$workspace/welcome")({
	beforeLoad: ({ context: { workspace } }) => {
		if (!needsOnboarding(workspace)) throw redirect(workspaceLink(workspace));
	},
	component: Outlet,
});
