import { Link } from "@tanstack/react-router";
import { ChevronsUpDown, ShieldCheck } from "lucide-react";
import { SignOutButton } from "#/components/auth/sign-out-button";
import LocaleSwitcher from "#/components/LocaleSwitcher";
import ThemeSwitcher from "#/components/ThemeSwitcher";
import { buttonVariants } from "#/components/ui/button";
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
import { UserAvatar } from "#/components/user-avatar";
import { useMe } from "#/hooks/use-me";
import { adminLink } from "#/lib/links";
import { isAdmin } from "#/lib/permissions";
import { m } from "#/paraglide/messages";

/** A popover instead of a menu, because a menu may not contain toggle groups. */
export function ProfileMenu() {
	const me = useMe();
	const { username } = me;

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
						<UserAvatar username={username} />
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
						{isAdmin(me) && (
							<Link
								{...adminLink}
								className={buttonVariants({ variant: "outline", size: "sm" })}
							>
								<ShieldCheck />
								{m.admin_title()}
							</Link>
						)}
						<SignOutButton />
					</PopoverContent>
				</Popover>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
