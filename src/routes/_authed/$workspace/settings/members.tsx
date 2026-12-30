import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";
import { InviteList } from "#/components/members/invite-list";
import { MemberList } from "#/components/members/member-list";
import { Page } from "#/components/page";
import { buttonVariants } from "#/components/ui/button";
import { invitesQuery } from "#/hooks/use-invites";
import { membersQuery } from "#/hooks/use-members";
import { useWorkspace } from "#/hooks/use-workspace";
import { newInviteLink } from "#/lib/links";
import { can } from "#/lib/permissions";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/settings/members")({
	loader: async ({ context: { queryClient, workspace } }) => {
		await Promise.all([
			queryClient.ensureQueryData(membersQuery(workspace)),
			can(workspace.role, "invites.manage") &&
				queryClient.ensureQueryData(invitesQuery(workspace)),
		]);
		return { crumb: m.members_title() };
	},
	component: Members,
});

function Members() {
	const workspace = useWorkspace();

	return (
		<Page title={m.members_title()}>
			<MemberList />
			{can(workspace.role, "invites.manage") && (
				<section className="flex flex-col gap-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<h2 className="text-xl font-semibold">{m.invites_title()}</h2>
						<Link {...newInviteLink(workspace)} className={buttonVariants()}>
							<UserPlus />
							{m.invite_member()}
						</Link>
					</div>
					<InviteList />
				</section>
			)}
			<Outlet />
		</Page>
	);
}
