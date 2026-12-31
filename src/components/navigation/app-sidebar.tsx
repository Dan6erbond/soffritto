import { Link, useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
	useSidebar,
} from "#/components/ui/sidebar";
import { m } from "#/paraglide/messages";
import type { NavigationItem } from "./items";
import { ProfileMenu } from "./profile-menu";

type AppSidebarProps = { switcher: ReactNode; items: NavigationItem[] };

export function AppSidebar({ switcher, items }: AppSidebarProps) {
	const router = useRouter();
	const { setOpenMobile } = useSidebar();

	// On a phone the sidebar covers the page, so it closes when a link is followed.
	useEffect(
		() => router.subscribe("onBeforeNavigate", () => setOpenMobile(false)),
		[router, setOpenMobile],
	);

	return (
		<Sidebar collapsible="icon">
			<SidebarHeader>{switcher}</SidebarHeader>
			<SidebarContent>
				<SidebarGroup role="navigation" aria-label={m.nav_label()}>
					<SidebarMenu>
						{items.map(({ label, icon: Icon, link, exact, Below }) => (
							<SidebarMenuItem key={label()}>
								<SidebarMenuButton
									tooltip={label()}
									render={
										<Link
											{...link}
											activeOptions={{ exact, includeSearch: false }}
											activeProps={{ "data-active": true }}
										/>
									}
								>
									<Icon />
									<span>{label()}</span>
								</SidebarMenuButton>
								{Below && <Below />}
							</SidebarMenuItem>
						))}
					</SidebarMenu>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter>
				<ProfileMenu />
			</SidebarFooter>
			<SidebarRail aria-label={m.sidebar_toggle()} title={m.sidebar_toggle()} />
		</Sidebar>
	);
}
