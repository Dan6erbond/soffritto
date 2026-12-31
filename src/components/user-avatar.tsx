import type { ComponentProps } from "react";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import type { PublicUser } from "#/lib/schemas/user";

/** Goes next to the name, so screen readers skip it. */
export function UserAvatar({
	username,
	size,
}: Pick<PublicUser, "username"> & Pick<ComponentProps<typeof Avatar>, "size">) {
	return (
		<Avatar size={size} aria-hidden>
			<AvatarFallback>{username.slice(0, 2).toUpperCase()}</AvatarFallback>
		</Avatar>
	);
}
