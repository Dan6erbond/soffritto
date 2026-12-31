import type { ReactNode } from "react";
import { Crumbs } from "#/components/crumbs";
import { IconTooltip } from "#/components/icon-tooltip";
import { SidebarProvider, SidebarTrigger } from "#/components/ui/sidebar";
import { useCookieState } from "#/hooks/use-cookie-state";
import { m } from "#/paraglide/messages";
import { AppSidebar } from "./app-sidebar";
import { BottomBar } from "./bottom-bar";
import type { NavigationItem } from "./items";

type AppFrameProps = {
	/** Stands at the top of the sidebar, and says where someone is. */
	switcher: ReactNode;
	items: NavigationItem[];
	children: ReactNode;
};

/** The navigation around the pages of a workspace, or around those for admins. */
export function AppFrame({ switcher, items, children }: AppFrameProps) {
	const [open, setOpen] = useCookieState("sidebarOpen");

	return (
		<SidebarProvider open={open} onOpenChange={setOpen}>
			<AppSidebar switcher={switcher} items={items} />
			<div className="flex min-w-0 flex-1 flex-col has-data-fills-screen:h-dvh">
				<header className="flex h-14 items-center gap-2 border-b px-4">
					<IconTooltip label={m.sidebar_toggle()}>
						<SidebarTrigger className="hidden md:inline-flex" />
					</IconTooltip>
					<Crumbs />
				</header>
				{children}
				<BottomBar items={items} />
			</div>
		</SidebarProvider>
	);
}
