import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useSidebar } from "#/components/ui/sidebar";
import { useWorkspace } from "#/hooks/use-workspace";
import { m } from "#/paraglide/messages";
import { navigationItems } from "./items";

const place =
	"flex flex-1 flex-col items-center gap-1 rounded-md py-2 text-xs text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring data-active:text-primary";

/** The main places on a phone. "More" opens the sidebar, which has them all. */
export function BottomBar() {
	const workspace = useWorkspace();
	const { setOpenMobile } = useSidebar();

	return (
		<nav
			aria-label={m.nav_main_label()}
			className="sticky bottom-0 z-10 mt-auto flex border-t bg-background px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
		>
			{navigationItems
				.filter(({ inBottomBar }) => inBottomBar)
				.map(({ label, icon: Icon, link, exact }) => (
					<Link
						key={label()}
						{...link(workspace)}
						activeOptions={{ exact, includeSearch: false }}
						activeProps={{ "data-active": true }}
						className={place}
					>
						<Icon className="size-5" />
						{label()}
					</Link>
				))}
			<button
				type="button"
				className={place}
				onClick={() => setOpenMobile(true)}
			>
				<Menu className="size-5" />
				{m.nav_more()}
			</button>
		</nav>
	);
}
