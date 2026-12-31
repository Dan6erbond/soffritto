import { useSuspenseQuery } from "@tanstack/react-query";
import {
	createFileRoute,
	Navigate,
	notFound,
	Outlet,
	redirect,
	useMatch,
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
import { onboardingLink } from "#/lib/links";
import { needsOnboarding } from "#/lib/onboarding";

const WELCOME = "/_authed/$workspace/welcome";

const createEntity = {
	ingredient: lazy(() => import("#/components/ingredients/create-ingredient")),
};

export const Route = createFileRoute("/_authed/$workspace")({
	// Pages below find the workspace in their route context, and in useWorkspace().
	beforeLoad: async ({ context, params, matches }) => {
		const workspace = await context.queryClient.ensureQueryData(
			workspaceQuery(params.workspace),
		);
		if (!workspace) throw notFound();
		const isOnboarding = matches.some(({ routeId }) => routeId === WELCOME);
		if (needsOnboarding(workspace) && !isOnboarding) {
			throw redirect(onboardingLink(workspace));
		}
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

	const onboarding = useMatch({ from: WELCOME, shouldThrow: false });

	useEffect(() => {
		writePreference("lastWorkspace", slug);
	}, [slug]);

	// Someone left or was removed while the page was open. The start page finds
	// another workspace for them.
	if (!workspace) return <Navigate to="/" replace />;

	if (onboarding) return <Outlet />;

	return (
		<AppFrame
			switcher={<WorkspaceSwitcher />}
			items={workspaceItems(workspace)}
			jobs={{ workspaceId: workspace._id }}
		>
			<CreateEntityContext value={createEntity}>
				<Outlet />
			</CreateEntityContext>
		</AppFrame>
	);
}
