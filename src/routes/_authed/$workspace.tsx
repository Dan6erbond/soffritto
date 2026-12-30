import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { NotFoundPage } from "#/components/error-pages";
import { AppFrame } from "#/components/navigation/app-frame";
import { meQuery } from "#/hooks/use-me";
import {
	useWorkspace,
	workspaceQuery,
	workspacesQuery,
} from "#/hooks/use-workspace";
import { writePreference } from "#/lib/cookies";

export const Route = createFileRoute("/_authed/$workspace")({
	// Pages below find the workspace in their route context, and in useWorkspace().
	beforeLoad: async ({ context, params }) => {
		const workspace = await context.queryClient.ensureQueryData(
			workspaceQuery(params.workspace),
		);
		if (!workspace) throw notFound();
		return { workspace };
	},
	loader: async ({ context }) => {
		await Promise.all([
			context.queryClient.ensureQueryData(workspacesQuery),
			context.queryClient.ensureQueryData(meQuery),
		]);
		return { crumb: context.workspace.name };
	},
	component: WorkspaceLayout,
	notFoundComponent: NotFoundPage,
});

function WorkspaceLayout() {
	const workspace = useWorkspace();

	useEffect(() => {
		writePreference("lastWorkspace", workspace.slug);
	}, [workspace.slug]);

	return (
		<AppFrame>
			<Outlet />
		</AppFrame>
	);
}
