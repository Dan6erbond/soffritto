import type { LinkProps } from "@tanstack/react-router";
import {
	Carrot,
	CookingPot,
	House,
	type LucideIcon,
	MessageCircle,
	ShieldCheck,
	Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { RecentChats } from "#/components/chat/recent-chats";
import {
	adminFoodsLink,
	adminLink,
	chatLink,
	ingredientsLink,
	recipesLink,
	usersLink,
	workspaceLink,
} from "#/lib/links";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";

export type NavigationItem = {
	label: () => string;
	icon: LucideIcon;
	link: LinkProps;
	/** Also in the bottom bar on phones, which has room for four. */
	inBottomBar: boolean;
	/** Not shown as open on the pages below it. */
	exact?: boolean;
	/** What the sidebar lists under it, such as the records that were used last. */
	Below?: ComponentType;
};

/** The places of a workspace. A new feature adds itself here, and only here. */
export const workspaceItems = (
	workspace: MemberWorkspace,
): NavigationItem[] => [
	{
		label: m.nav_start,
		icon: House,
		link: workspaceLink(workspace),
		inBottomBar: true,
		exact: true,
	},
	{
		label: m.recipes_title,
		icon: CookingPot,
		link: recipesLink(workspace),
		inBottomBar: true,
	},
	{
		label: m.ingredients_title,
		icon: Carrot,
		link: ingredientsLink(workspace),
		inBottomBar: true,
	},
	{
		label: m.chat_title,
		icon: MessageCircle,
		link: chatLink(workspace),
		inBottomBar: true,
		Below: RecentChats,
	},
];

/** The pages for admins of the instance. */
export const adminItems: NavigationItem[] = [
	{
		label: m.admin_overview,
		icon: ShieldCheck,
		link: adminLink,
		inBottomBar: true,
		exact: true,
	},
	{
		label: m.foods_title,
		icon: Carrot,
		link: adminFoodsLink,
		inBottomBar: true,
	},
	{ label: m.users_title, icon: Users, link: usersLink, inBottomBar: true },
];
