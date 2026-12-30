import type { LinkProps } from "@tanstack/react-router";
import { Carrot, House, type LucideIcon } from "lucide-react";
import { ingredientsLink, workspaceLink } from "#/lib/links";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";

type NavigationItem = {
	label: () => string;
	icon: LucideIcon;
	link: (workspace: MemberWorkspace) => LinkProps;
	/** Also in the bottom bar on phones, which has room for four. */
	inBottomBar: boolean;
	/** Not shown as open on the pages below it. */
	exact?: boolean;
};

/** The places of a workspace. A new feature adds itself here, and only here. */
export const navigationItems: NavigationItem[] = [
	{
		label: m.nav_start,
		icon: House,
		link: workspaceLink,
		inBottomBar: true,
		exact: true,
	},
	{
		label: m.ingredients_title,
		icon: Carrot,
		link: ingredientsLink,
		inBottomBar: true,
	},
];
