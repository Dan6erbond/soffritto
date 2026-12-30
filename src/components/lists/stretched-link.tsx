import { createLink } from "@tanstack/react-router";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { Card } from "#/components/ui/card";

/**
 * A card that opens through the one `StretchedLink` in it. Give other buttons, links
 * and badges in it `relative z-10`, or the link covers them. Nothing around the link
 * may be `relative`, because the link stretches to its nearest `relative` parent.
 */
export function LinkCard({ className, ...props }: ComponentProps<typeof Card>) {
	return (
		<Card
			className={cn(
				"relative hover:bg-muted/50 has-[a[data-stretched]:focus-visible]:ring-2 has-[a[data-stretched]:focus-visible]:ring-ring",
				className,
			)}
			{...props}
		/>
	);
}

/** The title of a `LinkCard` or of a `relative` table row, and its link. */
export const StretchedLink = createLink(
	({ className, ...props }: ComponentProps<"a">) => (
		<a
			data-stretched
			// Otherwise the browser drags the link when someone drags the card.
			draggable={false}
			className={cn(
				"outline-none after:absolute after:inset-0 after:content-['']",
				className,
			)}
			{...props}
		/>
	),
);
