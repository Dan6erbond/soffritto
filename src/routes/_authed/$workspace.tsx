import { useSuspenseQuery } from "@tanstack/react-query";
import {
	createFileRoute,
	Navigate,
	notFound,
	Outlet,
} from "@tanstack/react-router";
import { lazy, useEffect } from "react";
import { CreateEntityContext } from "#/components/entities/create-entity";
import { NotFoundPage } from "#/components/error-pages";
import { AppFrame } from "#/components/navigation/app-frame";
import { workspaceItems } from "#/components/navigation/items";
import { WorkspaceSwitcher } from "#/components/navigation/workspace-switcher";
import { meQuery } from "#/hooks/use-me";
import { workspaceQuery, workspacesQuery } from "#/hooks/use-workspace";
import { writePreference } from "#/lib/cookies";

const createEntity = {
	ingredient: lazy(() => import("#/components/ingredients/create-ingredient")),
};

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
	const { workspace: slug } = Route.useParams();
	const { data: workspace } = useSuspenseQuery(workspaceQuery(slug));

	useEffect(() => {
		writePreference("lastWorkspace", slug);
	}, [slug]);

	// Someone left or was removed while the page was open. The start page finds
	// another workspace for them.
	if (!workspace) return <Navigate to="/" replace />;

	return (
		<AppFrame
			switcher={<WorkspaceSwitcher />}
			items={workspaceItems(workspace)}
		>
			<CreateEntityContext value={createEntity}>
				<Outlet />
			</CreateEntityContext>
		</AppFrame>
	);
}
