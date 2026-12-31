import { type PropsWithChildren, useRef } from "react";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { useRouteDrawer } from "#/hooks/use-route-drawer";

type RouteDrawerProps = PropsWithChildren<{
	title: string;
	/** The language of the title, if it's content. */
	lang?: string;
	/** From below, for what is quick to do with a thumb. */
	side?: "right" | "bottom";
	/** Goes back to the page behind the drawer. */
	leave: () => void;
}>;

/** A drawer with an address of its own and room for a record or a form. */
export function RouteDrawer({
	title,
	lang,
	side = "right",
	leave,
	children,
}: RouteDrawerProps) {
	const popup = useRef<HTMLDivElement>(null);

	return (
		<Sheet {...useRouteDrawer(leave)}>
			<SheetContent
				ref={popup}
				side={side}
				// Without a form, the first focus would open the preview of a badge.
				initialFocus={() =>
					popup.current?.querySelector("form") ? true : popup.current
				}
				className="data-[side=bottom]:h-[92dvh] data-[side=bottom]:rounded-t-xl data-[side=right]:w-full data-[side=right]:sm:max-w-lg outline-none"
			>
				<SheetHeader className="pr-12">
					<SheetTitle className="text-xl wrap-anywhere" lang={lang}>
						{title}
					</SheetTitle>
				</SheetHeader>
				<div className="flex flex-1 flex-col gap-6 overflow-y-auto bg-inherit px-4 pb-4">
					{children}
				</div>
			</SheetContent>
		</Sheet>
	);
}
