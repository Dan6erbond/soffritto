import { Link, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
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
import { useWorkspace } from "#/hooks/use-workspace";
import { m } from "#/paraglide/messages";
import { navigationItems } from "./items";
import { ProfileMenu } from "./profile-menu";
import { WorkspaceSwitcher } from "./workspace-switcher";

export function AppSidebar() {
	const workspace = useWorkspace();
	const router = useRouter();
	const { setOpenMobile } = useSidebar();

	// On a phone the sidebar covers the page, so it closes when a link is followed.
	useEffect(
		() => router.subscribe("onBeforeNavigate", () => setOpenMobile(false)),
		[router, setOpenMobile],
	);

	return (
		<Sidebar collapsible="icon">
			<SidebarHeader>
				<WorkspaceSwitcher />
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup role="navigation" aria-label={m.nav_label()}>
					<SidebarMenu>
						{navigationItems.map(({ label, icon: Icon, link, exact }) => (
							<SidebarMenuItem key={label()}>
								<SidebarMenuButton
									tooltip={label()}
									render={
										<Link
											{...link(workspace)}
											activeOptions={{ exact, includeSearch: false }}
											activeProps={{ "data-active": true }}
										/>
									}
								>
									<Icon />
									<span>{label()}</span>
								</SidebarMenuButton>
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
