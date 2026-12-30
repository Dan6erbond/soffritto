import { MappedBadge } from "#/components/choices/mapped-badge";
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
import { useMembers } from "#/hooks/use-members";
import { roleIcons, roleLabels } from "#/lib/workspace";
import { m } from "#/paraglide/messages";

export function MemberList() {
	const members = useMembers();
	const formatDate = useFormatDate();

	return (
		<ItemGroup>
			{members.map(({ _id, username, role, joinedAt }) => (
				<Item key={_id} role="listitem" variant="outline">
					<ItemMedia>
						<UserAvatar username={username} />
					</ItemMedia>
					<ItemContent>
						<ItemTitle>{username}</ItemTitle>
						<ItemDescription>
							{m.member_joined({ date: formatDate(joinedAt) })}
						</ItemDescription>
					</ItemContent>
					<ItemActions>
						<MappedBadge labels={roleLabels} icons={roleIcons} value={role} />
					</ItemActions>
				</Item>
			))}
		</ItemGroup>
	);
}
