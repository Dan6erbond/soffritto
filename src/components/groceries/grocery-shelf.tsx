import { Link } from "@tanstack/react-router";
import { Ellipsis } from "lucide-react";
import type { ReactNode } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { buttonVariants } from "#/components/ui/button";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, groceryLink } from "#/lib/links";
import type { ShownGrocery } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";
import { GroceryCard } from "./grocery-card";

/** Cards under a heading, such as those of one category. */
export function GroceryShelf({
	title,
	cards,
	onTap,
}: {
	title: ReactNode;
	cards: ShownGrocery[];
	onTap: (card: ShownGrocery) => void;
}) {
	return (
		<section className="@container flex flex-col gap-2">
			<h2 className="flex items-center gap-2 font-medium">{title}</h2>
			<ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @xl:grid-cols-4">
				{cards.map((card) => (
					<li key={card.clientId} className="relative">
						<GroceryCard card={card} onTap={() => onTap(card)} />
						<DetailsLink card={card} />
					</li>
				))}
			</ul>
		</section>
	);
}

function DetailsLink({ card }: { card: ShownGrocery }) {
	const workspace = useWorkspace();
	const name = useLocalized()(card.name)?.value ?? "";
	return (
		<IconTooltip label={m.groceries_details_of({ name })}>
			<Link
				{...groceryLink(workspace, card)}
				{...behindDrawer}
				className={buttonVariants({
					variant: "ghost",
					size: "icon",
					className: "absolute top-1 right-1",
				})}
			>
				<Ellipsis />
			</Link>
		</IconTooltip>
	);
}
