import { cn } from "cn";
import type { ReactNode } from "react";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { useRouteDrawer } from "#/hooks/use-route-drawer";
import { m } from "#/paraglide/messages";

/** The versions of a record next to the open one. Where there is no room, one at a time. */
export function HistorySheet({
	list,
	isVersionOpen,
	children,
	leave,
}: {
	list: ReactNode;
	isVersionOpen: boolean;
	/** The open version. */
	children: ReactNode;
	/** Goes back to the page behind the sheet. */
	leave: () => void;
}) {
	return (
		<Sheet {...useRouteDrawer(leave)}>
			<SheetContent className="@container gap-0 outline-none data-[side=right]:w-full data-[side=right]:sm:max-w-6xl">
				<SheetHeader className="border-b pr-12">
					<SheetTitle className="text-xl">{m.history()}</SheetTitle>
				</SheetHeader>
				<div className="flex min-h-0 flex-1">
					<div
						className={cn(
							"w-full overflow-y-auto p-2 @4xl:block @4xl:w-80 @4xl:shrink-0 @4xl:border-r",
							isVersionOpen && "hidden",
						)}
					>
						{list}
					</div>
					<div
						className={cn(
							"min-w-0 flex-1 overflow-y-auto p-4 @4xl:block",
							!isVersionOpen && "hidden",
						)}
					>
						{isVersionOpen ? (
							children
						) : (
							<p className="text-muted-foreground">{m.version_pick()}</p>
						)}
					</div>
				</div>
			</SheetContent>
		</Sheet>
	);
}
