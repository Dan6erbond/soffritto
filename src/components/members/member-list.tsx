import { MappedBadge } from "#/components/choices/mapped-badge";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { errorTexts } from "#/components/error-text";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemFooter,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { UserAvatar } from "#/components/user-avatar";
import { useFormatDate } from "#/hooks/use-format-date";
import { useMe } from "#/hooks/use-me";
import { useMembers } from "#/hooks/use-members";
import { useWorkspace } from "#/hooks/use-workspace";
import { isLastOwner } from "#/lib/members";
import { can } from "#/lib/permissions";
import type { ListedMember } from "#/lib/schemas/workspace";
import { roleIcons, roleLabels } from "#/lib/workspace";
import { m } from "#/paraglide/messages";
import { RoleSelect } from "./role-select";
import { useMemberActions } from "./use-member-actions";

export function MemberList() {
	const members = useMembers();

	return (
		<ItemGroup aria-label={m.members_title()}>
			{members.map((member) => (
				<MemberItem
					key={member._id}
					member={member}
					isLastOwner={isLastOwner(members, member)}
				/>
			))}
		</ItemGroup>
	);
}

type MemberItemProps = { member: ListedMember; isLastOwner: boolean };

function MemberItem({ member, isLastOwner }: MemberItemProps) {
	const { username, userId, role, joinedAt } = member;
	const workspace = useWorkspace();
	const isMe = useMe().id === userId;
	const formatDate = useFormatDate();
	const actions = useMemberActions(member);

	return (
		<Item role="listitem" variant="outline">
			<ItemMedia>
				<UserAvatar username={username} />
			</ItemMedia>
			<ItemContent>
				<ItemTitle>
					{username}
					{isMe && <Badge variant="outline">{m.member_you()}</Badge>}
				</ItemTitle>
				<ItemDescription>
					{m.member_joined({ date: formatDate(joinedAt) })}
				</ItemDescription>
			</ItemContent>
			<ItemActions>
				{can(workspace.role, "members.manage") ? (
					<RoleSelect member={member} disabled={isLastOwner} />
				) : (
					<MappedBadge labels={roleLabels} icons={roleIcons} value={role} />
				)}
				{actions.map(({ label, icon: Icon, title, description, run }) => (
					<ConfirmDialog
						key={label}
						trigger={
							<Button variant="ghost" disabled={isLastOwner}>
								<Icon />
								{label}
							</Button>
						}
						title={title}
						description={description}
						confirm={label}
						onConfirm={run}
					/>
				))}
			</ItemActions>
			{isMe && isLastOwner && (
				<ItemFooter className="text-muted-foreground">
					{errorTexts.last_owner()}
				</ItemFooter>
			)}
		</Item>
	);
}
