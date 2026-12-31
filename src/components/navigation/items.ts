import type { LinkProps } from "@tanstack/react-router";
import {
	Carrot,
	CookingPot,
	House,
	type LucideIcon,
	ShieldCheck,
	ShoppingBasket,
	Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { GroceryListLinks } from "#/components/groceries/list-links";
import {
	adminFoodsLink,
	adminLink,
	groceriesLink,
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
	/** What the sidebar shows below it, such as every grocery list. */
	Below?: ComponentType;
	/** Not shown as open on the pages below it. */
	exact?: boolean;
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
		label: m.groceries_title,
		icon: ShoppingBasket,
		link: groceriesLink(workspace),
		inBottomBar: true,
		Below: GroceryListLinks,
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
