import { UserMinus } from "lucide-react";
import type { RecordAction } from "#/components/action-buttons";
import { useMe } from "#/hooks/use-me";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { can } from "#/lib/permissions";
import type { ListedMember } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/** What the signed-in person may do with another member. */
export function useMemberActions({
	_id: memberId,
	userId,
	username,
}: ListedMember): RecordAction[] {
	const { _id: workspaceId, role } = useWorkspace();
	const isMe = useMe().id === userId;
	const remove = useSave(api.members.remove, {
		saved: () => m.member_removed({ username }),
	});

	if (isMe || !can(role, "members.manage")) return [];
	return [
		{
			label: m.member_remove(),
			icon: UserMinus,
			isPending: remove.isPending,
			confirm: {
				title: m.member_remove_title({ username }),
				description: m.member_remove_description(),
			},
			run: () => remove.mutate({ workspaceId, memberId }),
		},
	];
}
