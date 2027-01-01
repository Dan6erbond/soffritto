import type { ReactElement, ReactNode } from "react";
import { useIsMobile } from "#/hooks/use-mobile";
import {
	Popover,
	PopoverContent,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger,
} from "./ui/popover";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "./ui/sheet";

/** A few fields next to the button that opens them. On a phone, they come from below. */
export function PopoverSheet({
	trigger,
	title,
	children,
}: {
	trigger: ReactElement;
	title: string;
	children: ReactNode;
}) {
	if (useIsMobile()) {
		return (
			<Sheet>
				<SheetTrigger render={trigger} />
				<SheetContent side="bottom">
					<SheetHeader>
						<SheetTitle>{title}</SheetTitle>
					</SheetHeader>
					<div className="flex flex-col gap-4 px-4 pb-6">{children}</div>
				</SheetContent>
			</Sheet>
		);
	}
	return (
		<Popover>
			<PopoverTrigger render={trigger} />
			<PopoverContent align="start" className="gap-4 p-4">
				<PopoverHeader>
					<PopoverTitle>{title}</PopoverTitle>
				</PopoverHeader>
				{children}
			</PopoverContent>
		</Popover>
	);
}
