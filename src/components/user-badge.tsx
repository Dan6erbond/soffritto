import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "#/components/ui/hover-card";
import type { PublicUser } from "#/lib/schemas/user";
import { UserAvatar } from "./user-avatar";

/** Someone's picture, which says on hover who it is and what they have to do with this. */
export function UserBadge({
	user,
	label,
}: {
	user: PublicUser;
	label: string;
}) {
	return (
		<HoverCard>
			<HoverCardTrigger
				delay={300}
				render={<button type="button" aria-label={label} />}
				className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<UserAvatar username={user.username} />
			</HoverCardTrigger>
			<HoverCardContent className="flex w-auto items-center gap-3">
				<UserAvatar username={user.username} />
				<p>{label}</p>
			</HoverCardContent>
		</HoverCard>
	);
}
