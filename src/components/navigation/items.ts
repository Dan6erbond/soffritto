import { House, type LucideIcon } from "lucide-react";
import { workspaceLink } from "#/lib/links";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";

type NavigationItem = {
	label: () => string;
	icon: LucideIcon;
	link: (workspace: MemberWorkspace) => ReturnType<typeof workspaceLink>;
	/** Also in the bottom bar on phones, which has room for four. */
	inBottomBar: boolean;
};

/** The places of a workspace. A new feature adds itself here, and only here. */
export const navigationItems: NavigationItem[] = [
	{ label: m.nav_start, icon: House, link: workspaceLink, inBottomBar: true },
];
