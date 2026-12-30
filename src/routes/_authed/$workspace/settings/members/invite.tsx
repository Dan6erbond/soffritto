import { createFileRoute, redirect } from "@tanstack/react-router";
import {
	CopyInviteButton,
	useInviteUrl,
} from "#/components/members/copy-invite-button";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { useRouteDrawer } from "#/hooks/use-route-drawer";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { membersLink } from "#/lib/links";
import { can } from "#/lib/permissions";
import type { ListedInvite } from "#/lib/schemas/invite";
import { m } from "#/paraglide/messages";
import { api } from "../../../../../../convex/_generated/api";

export const Route = createFileRoute(
	"/_authed/$workspace/settings/members/invite",
)({
	beforeLoad: ({ context: { workspace } }) => {
		if (!can(workspace.role, "invites.manage")) {
			throw redirect(membersLink(workspace));
		}
	},
	loader: () => ({ crumb: m.invite_member() }),
	component: InviteDrawer,
});

function InviteDrawer() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const drawer = useRouteDrawer(() =>
		navigate({ ...membersLink(workspace), replace: true }),
	);
	const create = useSave(api.invites.create, { saved: m.invite_created });

	return (
		<Sheet {...drawer}>
			<SheetContent>
				<SheetHeader>
					<SheetTitle>{m.invite_member()}</SheetTitle>
					<SheetDescription>{m.invite_explanation()}</SheetDescription>
				</SheetHeader>
				{create.data && <InviteUrl token={create.data} />}
				<SheetFooter className="mt-0">
					{create.data ? (
						<CopyInviteButton token={create.data} />
					) : (
						<Button
							disabled={create.isPending}
							onClick={() => create.mutate({ workspaceId: workspace._id })}
						>
							{m.invite_create()}
						</Button>
					)}
				</SheetFooter>
			</SheetContent>
		</Sheet>
	);
}

function InviteUrl({ token }: Pick<ListedInvite, "token">) {
	return (
		<div className="px-4">
			<Input
				readOnly
				aria-label={m.invite_link_label()}
				value={useInviteUrl({ token })}
				onFocus={(event) => event.target.select()}
			/>
		</div>
	);
}
