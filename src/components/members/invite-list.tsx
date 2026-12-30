import { ConfirmDialog } from "#/components/confirm-dialog";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemTitle,
} from "#/components/ui/item";
import { useFormatDate } from "#/hooks/use-format-date";
import { useOpenInvites } from "#/hooks/use-invites";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";
import { CopyInviteButton } from "./copy-invite-button";

export function InviteList() {
	const { _id: workspaceId } = useWorkspace();
	const invites = useOpenInvites();
	const formatDate = useFormatDate();
	const revoke = useSave(api.invites.revoke, { saved: m.invite_revoked });

	if (invites.length === 0) {
		return <p className="text-muted-foreground">{m.invites_none()}</p>;
	}
	return (
		<ItemGroup aria-label={m.invites_title()}>
			{invites.map(({ _id: inviteId, token, invitedBy, expiresAt }) => (
				<Item key={inviteId} role="listitem" variant="outline">
					<ItemContent>
						<ItemTitle>{m.invite_from({ username: invitedBy })}</ItemTitle>
						<ItemDescription>
							{m.invite_expires({ date: formatDate(expiresAt) })}
						</ItemDescription>
					</ItemContent>
					<ItemActions>
						<CopyInviteButton token={token} />
						<ConfirmDialog
							trigger={<Button variant="ghost">{m.invite_revoke()}</Button>}
							title={m.invite_revoke_title()}
							description={m.invite_revoke_description()}
							confirm={m.invite_revoke()}
							onConfirm={() => revoke.mutate({ workspaceId, inviteId })}
						/>
					</ItemActions>
				</Item>
			))}
		</ItemGroup>
	);
}
