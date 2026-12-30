import {
	createFileRoute,
	Link,
	notFound,
	Outlet,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { SignOutButton } from "#/components/auth/sign-out-button";
import { Crumbs } from "#/components/crumbs";
import { NotFoundPage } from "#/components/error-pages";
import LocaleSwitcher from "#/components/LocaleSwitcher";
import ThemeSwitcher from "#/components/ThemeSwitcher";
import { buttonVariants } from "#/components/ui/button";
import { useWorkspace, workspaceQuery } from "#/hooks/use-workspace";
import { writePreference } from "#/lib/cookies";
import { workspaceSettingsLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace")({
	// Pages below find the workspace in their route context, and in useWorkspace().
	beforeLoad: async ({ context, params }) => {
		const workspace = await context.queryClient.ensureQueryData(
			workspaceQuery(params.workspace),
		);
		if (!workspace) throw notFound();
		return { workspace };
	},
	loader: ({ context }) => ({ crumb: context.workspace.name }),
	component: WorkspaceLayout,
	notFoundComponent: NotFoundPage,
});

function WorkspaceLayout() {
	const workspace = useWorkspace();

	useEffect(() => {
		writePreference("lastWorkspace", workspace.slug);
	}, [workspace.slug]);

	return (
		<>
			<header className="flex flex-wrap items-center gap-4 border-b p-4">
				<Crumbs />
				<div className="ml-auto flex flex-wrap items-center gap-4">
					<Link
						{...workspaceSettingsLink(workspace)}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						{m.settings_title()}
					</Link>
					<LocaleSwitcher />
					<ThemeSwitcher />
					<SignOutButton />
				</div>
			</header>
			<Outlet />
		</>
	);
}
