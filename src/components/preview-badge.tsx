import { Link, type LinkProps } from "@tanstack/react-router";
import { type ReactElement, type ReactNode, useRef, useState } from "react";
import { buttonVariants } from "#/components/ui/button";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "#/components/ui/hover-card";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { useRouteDrawer } from "#/hooks/use-route-drawer";
import { m } from "#/paraglide/messages";

/**
 * Wraps a badge link with a hover preview on pointers and a bottom sheet on touchscreens.
 */
export function PreviewBadge({
	to,
	title,
	lang,
	trigger,
	children,
}: {
	to: LinkProps;
	title?: string;
	lang?: string;
	trigger: ReactElement;
	children: ReactNode;
}) {
	const pointer = useRef<string>(undefined);
	const [isSheetOpen, setSheetOpen] = useState(false);

	return (
		<>
			<HoverCard>
				<HoverCardTrigger
					delay={300}
					onPointerDown={(event) => {
						pointer.current = event.pointerType;
					}}
					onKeyDown={() => {
						pointer.current = undefined;
					}}
					onClick={(event) => {
						if (pointer.current !== "touch") return;
						event.preventDefault();
						setSheetOpen(true);
					}}
					render={trigger}
					className="relative z-10"
				/>
				<HoverCardContent className="flex flex-col gap-3">
					<p className="font-medium wrap-anywhere" lang={lang}>
						{title}
					</p>
					{children}
				</HoverCardContent>
			</HoverCard>
			{isSheetOpen && (
				<PreviewSheet
					leave={() => setSheetOpen(false)}
					title={title}
					lang={lang}
				>
					{children}
					<Link
						{...to}
						className={buttonVariants()}
						onClick={() => setSheetOpen(false)}
					>
						{m.open()}
					</Link>
				</PreviewSheet>
			)}
		</>
	);
}

function PreviewSheet({
	leave,
	title,
	lang,
	children,
}: {
	leave: () => void;
	title?: string;
	lang?: string;
	children: ReactNode;
}) {
	return (
		<Sheet {...useRouteDrawer(leave)}>
			<SheetContent side="bottom">
				<SheetHeader className="pr-12">
					<SheetTitle className="wrap-anywhere" lang={lang}>
						{title}
					</SheetTitle>
				</SheetHeader>
				<div className="flex flex-col gap-4 px-4 pb-4">{children}</div>
			</SheetContent>
		</Sheet>
	);
}
