import { Link2Off } from "lucide-react";
import { ActionButtons } from "#/components/action-buttons";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { UserAvatar } from "#/components/user-avatar";
import { useFormatDate } from "#/hooks/use-format-date";
import { useOpenInvites } from "#/hooks/use-invites";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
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
					<ItemMedia>
						<UserAvatar username={invitedBy} />
					</ItemMedia>
					<ItemContent>
						<ItemTitle>{m.invite_from({ username: invitedBy })}</ItemTitle>
						<ItemDescription>
							{m.invite_expires({ date: formatDate(expiresAt) })}
						</ItemDescription>
					</ItemContent>
					<ItemActions>
						<CopyInviteButton token={token} />
						<ActionButtons
							variant="ghost"
							actions={[
								{
									label: m.invite_revoke(),
									icon: Link2Off,
									confirm: {
										title: m.invite_revoke_title(),
										description: m.invite_revoke_description(),
									},
									run: () => revoke.mutate({ workspaceId, inviteId }),
								},
							]}
						/>
					</ItemActions>
				</Item>
			))}
		</ItemGroup>
	);
}
