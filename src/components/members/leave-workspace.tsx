import { LogOut } from "lucide-react";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { errorTexts } from "#/components/error-text";
import { Button } from "#/components/ui/button";
import { useMe } from "#/hooks/use-me";
import { useMembers } from "#/hooks/use-members";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { isLastOwner } from "#/lib/members";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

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
			<ConfirmDialog
				trigger={
					<Button variant="outline" disabled={mustStay}>
						<LogOut />
						{m.member_leave()}
					</Button>
				}
				title={m.member_leave_title({ workspace })}
				description={m.member_leave_description()}
				confirm={m.member_leave()}
				onConfirm={() => leave.mutate({ workspaceId })}
			/>
			{mustStay && (
				<p className="text-sm text-muted-foreground">
					{errorTexts.last_owner()}
				</p>
			)}
		</div>
	);
}
