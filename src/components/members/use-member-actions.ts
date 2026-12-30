import { LogOut, type LucideIcon, UserMinus } from "lucide-react";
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
	/** Left out, every member may do it. */
	allow?: Permission;
	/** Whether it's about the signed-in person or about someone else. */
	forMe: boolean;
	title: string;
	description: string;
	run: () => void;
};

/** What the signed-in person may do with a member. Menus and buttons show this list. */
export function useMemberActions({ _id, userId, username }: ListedMember) {
	const { _id: workspaceId, name: workspace, role } = useWorkspace();
	const isMe = useMe().id === userId;
	const remove = useSave(api.members.remove, {
		saved: () => m.member_removed({ username }),
	});
	const leave = useSave(api.members.leave, {
		saved: () => m.member_left({ workspace }),
	});

	const actions: MemberAction[] = [
		{
			label: m.member_remove(),
			icon: UserMinus,
			allow: "members.manage",
			forMe: false,
			title: m.member_remove_title({ username }),
			description: m.member_remove_description(),
			run: () => remove.mutate({ workspaceId, memberId: _id }),
		},
		{
			label: m.member_leave(),
			icon: LogOut,
			forMe: true,
			title: m.member_leave_title({ workspace }),
			description: m.member_leave_description(),
			run: () => leave.mutate({ workspaceId }),
		},
	];
	return actions.filter(
		({ allow, forMe }) => forMe === isMe && (!allow || can(role, allow)),
	);
}
