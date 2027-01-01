import type { ReactNode } from "react";
import { useWorkspace } from "#/hooks/use-workspace";
import { groceryLink } from "#/lib/links";
import type { ShownGrocery } from "#/lib/schemas/grocery";
import { CardGrid } from "./card-grid";
import { DetailsLink } from "./details-link";
import { GroceryCard } from "./grocery-card";

/** Cards of a list under a heading, such as those of one category. */
export function GroceryShelf({
	title,
	cards,
	onTap,
}: {
	title: ReactNode;
	cards: ShownGrocery[];
	onTap: (card: ShownGrocery) => void;
}) {
	const workspace = useWorkspace();
	return (
		<CardGrid title={title}>
			{cards.map((card) => (
				<li key={card.clientId} className="relative">
					<GroceryCard card={card} onTap={() => onTap(card)} />
					<DetailsLink card={card} link={groceryLink(workspace, card)} />
				</li>
			))}
		</CardGrid>
	);
}
