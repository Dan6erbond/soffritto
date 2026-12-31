import { LogOut } from "lucide-react";
import { ActionButtons } from "#/components/action-buttons";
import { errorTexts } from "#/components/error-text";
import { useMe } from "#/hooks/use-me";
import { useMembers } from "#/hooks/use-members";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { isLastOwner } from "#/lib/members";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/** Ends the signed-in person's own membership. The last owner reads why they can't. */
export function LeaveWorkspace() {
	const { _id: workspaceId, name: workspace } = useWorkspace();
	const { id } = useMe();
	const members = useMembers();
	const me = members.find(({ userId }) => userId === id);
	const mustStay = me !== undefined && isLastOwner(members, me);
	const leave = useSave(api.members.leave, {
		saved: () => m.member_left({ workspace }),
	});

	return (
		<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
			<ActionButtons
				disabled={mustStay}
				actions={[
					{
						label: m.member_leave(),
						icon: LogOut,
						isPending: leave.isPending,
						confirm: {
							title: m.member_leave_title({ workspace }),
							description: m.member_leave_description(),
						},
						run: () => leave.mutate({ workspaceId }),
					},
				]}
			/>
			{mustStay && (
				<p className="text-sm text-muted-foreground">
					{errorTexts.last_owner()}
				</p>
			)}
		</div>
	);
}
