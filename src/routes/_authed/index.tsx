import { createFileRoute, redirect } from "@tanstack/react-router";
import { workspacesQuery } from "#/hooks/use-workspace";
import { readPreference } from "#/lib/cookies";
import { newWorkspaceLink, workspaceLink } from "#/lib/links";

/** Opens the last workspace, else another one of this person, else a form for the first. */
export const Route = createFileRoute("/_authed/")({
	beforeLoad: async ({ context }) => {
		const workspaces =
			await context.queryClient.ensureQueryData(workspacesQuery);
		const lastSlug = readPreference("lastWorkspace");
		const workspace =
			workspaces.find(({ slug }) => slug === lastSlug) ?? workspaces[0];
		throw redirect(workspace ? workspaceLink(workspace) : newWorkspaceLink);
	},
});
