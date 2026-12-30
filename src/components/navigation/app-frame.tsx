import type { ReactNode } from "react";
import { Crumbs } from "#/components/crumbs";
import { SidebarProvider, SidebarTrigger } from "#/components/ui/sidebar";
import { TooltipProvider } from "#/components/ui/tooltip";
import { useCookieState } from "#/hooks/use-cookie-state";
import { m } from "#/paraglide/messages";
import { AppSidebar } from "./app-sidebar";
import { BottomBar } from "./bottom-bar";

/** The navigation around every page of a workspace. */
export function AppFrame({ children }: { children: ReactNode }) {
	const [open, setOpen] = useCookieState("sidebarOpen");

	return (
		<TooltipProvider>
			<SidebarProvider open={open} onOpenChange={setOpen}>
				<AppSidebar />
				<div className="flex min-w-0 flex-1 flex-col">
					<header className="flex h-14 items-center gap-2 border-b px-4">
						<SidebarTrigger
							aria-label={m.sidebar_toggle()}
							className="hidden md:inline-flex"
						/>
						<Crumbs />
					</header>
					{children}
					<BottomBar />
				</div>
			</SidebarProvider>
		</TooltipProvider>
	);
}
