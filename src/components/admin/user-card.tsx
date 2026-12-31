import { useSuspenseQuery } from "@tanstack/react-query";
import { ActionButtons } from "#/components/action-buttons";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { errorTexts } from "#/components/error-text";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { UserAvatar } from "#/components/user-avatar";
import { useFormatDate } from "#/hooks/use-format-date";
import { isLastAdminQuery } from "#/hooks/use-instance";
import { useMe } from "#/hooks/use-me";
import type { ListedUser } from "#/lib/schemas/user";
import { instanceRoleIcons, instanceRoleLabels } from "#/lib/user";
import { m } from "#/paraglide/messages";
import { SuspendDialog } from "./suspend-dialog";
import { useUserActions } from "./use-user-actions";

export function UserCard({ user }: { user: ListedUser }) {
	const { _id, username, email, role, joinedAt, isSuspended } = user;
	const isMe = useMe().id === _id;
	const mustStayAdmin = useSuspenseQuery(isLastAdminQuery).data && isMe;
	const formatDate = useFormatDate();
	const actions = useUserActions(user);

	return (
		<Card className="h-full">
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<UserAvatar username={username} />
					<span className="truncate">{username}</span>
					{isMe && <Badge variant="outline">{m.member_you()}</Badge>}
				</CardTitle>
				<CardDescription className="truncate">{email}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-1 flex-col gap-2 text-sm">
				<div className="flex flex-wrap gap-2">
					<MappedBadge
						labels={instanceRoleLabels}
						icons={instanceRoleIcons}
						value={role}
					/>
					{isSuspended && (
						<Badge variant="destructive">{m.user_is_suspended()}</Badge>
					)}
				</div>
				{user.suspendedReason && (
					<p className="wrap-anywhere">
						{m.user_suspended_reason({ reason: user.suspendedReason })}
					</p>
				)}
				<p className="text-muted-foreground">
					{m.member_joined({ date: formatDate(joinedAt) })}
				</p>
				{mustStayAdmin && (
					<p className="text-muted-foreground">{errorTexts.last_admin()}</p>
				)}
			</CardContent>
			<CardFooter className="flex-wrap gap-2">
				<ActionButtons actions={actions} size="sm" disabled={mustStayAdmin} />
				{!isMe && !isSuspended && <SuspendDialog user={user} />}
			</CardFooter>
		</Card>
	);
}
