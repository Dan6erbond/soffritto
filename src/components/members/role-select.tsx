import { choiceItems } from "#/components/choices/choice-items";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useMembers } from "#/hooks/use-members";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	type ListedMember,
	workspaceRoleSchema,
} from "#/lib/schemas/workspace";
import { roleLabels } from "#/lib/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

type RoleSelectProps = { member: ListedMember; disabled: boolean };

/** Changes the role at once. */
export function RoleSelect({ member, disabled }: RoleSelectProps) {
	const { _id: workspaceId } = useWorkspace();
	const members = useMembers();
	const setRole = useSave(api.members.setRole, {
		saved: m.saved,
		optimistic: (queries, { memberId, role }) =>
			queries.setQuery(
				api.members.list,
				{ workspaceId },
				members.map((other) =>
					other._id === memberId ? { ...other, role } : other,
				),
			),
	});
	const items = choiceItems(workspaceRoleSchema.options, roleLabels);

	return (
		<Select
			items={items}
			value={member.role}
			disabled={disabled || setRole.isPending}
			onValueChange={(role) =>
				role && setRole.mutate({ workspaceId, memberId: member._id, role })
			}
		>
			<SelectTrigger aria-label={m.member_role({ username: member.username })}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{items.map(({ value, label }) => (
					<SelectItem key={value} value={value}>
						{label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
