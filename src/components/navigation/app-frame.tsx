import type { ReactNode } from "react";
import { Crumbs } from "#/components/crumbs";
import { IconTooltip } from "#/components/icon-tooltip";
import { JobsButton } from "#/components/jobs/jobs-button";
import { SidebarProvider, SidebarTrigger } from "#/components/ui/sidebar";
import { useCookieState } from "#/hooks/use-cookie-state";
import type { JobScope } from "#/hooks/use-jobs";
import { m } from "#/paraglide/messages";
import { AppSidebar } from "./app-sidebar";
import { BottomBar } from "./bottom-bar";
import type { NavigationItem } from "./items";

type AppFrameProps = {
	/** Stands at the top of the sidebar, and says where someone is. */
	switcher: ReactNode;
	items: NavigationItem[];
	/** Whose jobs the header shows. */
	jobs: JobScope;
	children: ReactNode;
};

/** The navigation around the pages of a workspace, or around those for admins. */
export function AppFrame({ switcher, items, jobs, children }: AppFrameProps) {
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
					<div className="ml-auto">
						<JobsButton {...jobs} />
					</div>
				</header>
				{children}
				<BottomBar items={items} />
			</div>
		</SidebarProvider>
	);
}
