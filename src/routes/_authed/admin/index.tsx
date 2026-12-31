import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { Page } from "#/components/page";
import { CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { workspacesQuery } from "#/hooks/use-workspace";
import { adminFoodsLink, newWorkspaceLink, usersLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/admin/")({
	component: Admin,
});

const places = [
	{
		link: adminFoodsLink,
		title: m.foods_title,
		hint: m.foods_hint,
	},
	{ link: usersLink, title: m.users_title, hint: m.users_hint },
];

/** For the first admin, who starts here without a workspace. */
const firstWorkspace = {
	link: newWorkspaceLink,
	title: m.workspace_new_title,
	hint: m.admin_first_workspace_hint,
};

function Admin() {
	const { data: workspaces } = useSuspenseQuery(workspacesQuery);
	const shown = workspaces.length > 0 ? places : [...places, firstWorkspace];

	return (
		<Page title={m.admin_title()}>
			<p>{m.admin_text()}</p>
			{shown.map(({ link, title, hint }) => (
				<LinkCard key={link.to}>
					<CardHeader>
						<CardTitle>
							<StretchedLink {...link}>{title()}</StretchedLink>
						</CardTitle>
						<CardDescription>{hint()}</CardDescription>
					</CardHeader>
				</LinkCard>
			))}
		</Page>
	);
}
