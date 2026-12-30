import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import type { PublicUser } from "#/lib/schemas/user";

export function UserAvatar({ username }: Pick<PublicUser, "username">) {
	return (
		<Avatar>
			<AvatarFallback>{username.slice(0, 2).toUpperCase()}</AvatarFallback>
		</Avatar>
	);
}
