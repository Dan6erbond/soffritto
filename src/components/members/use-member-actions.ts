import { type LucideIcon, UserMinus } from "lucide-react";
import { useMe } from "#/hooks/use-me";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { can, type Permission } from "#/lib/permissions";
import type { ListedMember } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

type MemberAction = {
	label: string;
	icon: LucideIcon;
	allow: Permission;
	title: string;
	description: string;
	run: () => void;
};

/** What the signed-in person may do with another member. Menus and buttons show this list. */
export function useMemberActions({ _id, userId, username }: ListedMember) {
	const { _id: workspaceId, role } = useWorkspace();
	const isMe = useMe().id === userId;
	const remove = useSave(api.members.remove, {
		saved: () => m.member_removed({ username }),
	});

	const actions: MemberAction[] = [
		{
			label: m.member_remove(),
			icon: UserMinus,
			allow: "members.manage",
			title: m.member_remove_title({ username }),
			description: m.member_remove_description(),
			run: () => remove.mutate({ workspaceId, memberId: _id }),
		},
	];
	return actions.filter(({ allow }) => !isMe && can(role, allow));
}
