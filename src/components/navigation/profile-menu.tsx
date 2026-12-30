import { ChevronsUpDown } from "lucide-react";
import { SignOutButton } from "#/components/auth/sign-out-button";
import LocaleSwitcher from "#/components/LocaleSwitcher";
import ThemeSwitcher from "#/components/ThemeSwitcher";
import { Avatar, AvatarFallback } from "#/components/ui/avatar";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "#/components/ui/popover";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "#/components/ui/sidebar";
import { useMe } from "#/hooks/use-me";
import { m } from "#/paraglide/messages";

/** A popover instead of a menu, because a menu may not contain toggle groups. */
export function ProfileMenu() {
	const { username } = useMe();

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<Popover>
					<PopoverTrigger
						render={
							<SidebarMenuButton
								size="lg"
								aria-label={m.profile_menu({ username })}
							/>
						}
					>
						<Avatar>
							<AvatarFallback>
								{username.slice(0, 2).toUpperCase()}
							</AvatarFallback>
						</Avatar>
						<span className="truncate">{username}</span>
						<ChevronsUpDown className="ml-auto" />
					</PopoverTrigger>
					<PopoverContent align="start" className="w-60 gap-4 p-4">
						<PopoverTitle className="truncate">{username}</PopoverTitle>
						<div className="flex flex-col gap-2">
							{m.theme_label()}
							<ThemeSwitcher />
						</div>
						<div className="flex flex-col gap-2">
							{m.language_label()}
							<LocaleSwitcher />
						</div>
						<SignOutButton />
					</PopoverContent>
				</Popover>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
