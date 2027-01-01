import { Link, type LinkProps } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import { IconTooltip } from "#/components/icon-tooltip";
import { buttonVariants } from "#/components/ui/button";
import { useLocalized } from "#/hooks/use-localized";
import type { ShownGrocery } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";

/** Opens the details of a card, from its corner. */
export function DetailsLink({
	card,
	link,
}: {
	card: ShownGrocery;
	link: LinkProps;
}) {
	const name = useLocalized()(card.name)?.value ?? "";
	return (
		<IconTooltip label={m.groceries_details_of({ name })}>
			<Link
				{...link}
				resetScroll={false}
				className={buttonVariants({
					variant: "ghost",
					size: "icon",
					className: "absolute top-0 right-0 size-10",
				})}
			>
				<Ellipsis />
			</Link>
		</IconTooltip>
	);
}
