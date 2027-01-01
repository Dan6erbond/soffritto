import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Pin, Trash2 } from "lucide-react";
import { ActionButtons, type RecordAction } from "#/components/action-buttons";
import { AuthorSections } from "#/components/authors";
import { RouteDrawer } from "#/components/route-drawer";
import {
	useGroceries,
	useGroceryActions,
	useGroceryLists,
} from "#/hooks/use-groceries";
import { useLocalized } from "#/hooks/use-localized";
import { groceryListName } from "#/lib/groceries/list-name";
import type { addGroceriesLink, groceryListLink } from "#/lib/links";
import type { ShownGrocery } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";
import { SpecifyGrocery } from "./specify-grocery";

/** The details of a card, over the page that it was opened from. */
export function GroceryDrawer({
	listId,
	cardId,
	back,
}: {
	listId: string;
	cardId: string;
	back: ReturnType<typeof addGroceriesLink | typeof groceryListLink>;
}) {
	const navigate = useNavigate();
	const { open, bought } = useGroceries(listId as ShownGrocery["listId"]);
	const localize = useLocalized();
	const card = [...open, ...bought].find(({ clientId }) => clientId === cardId);
	const name = localize(card?.name);
	const leave = () =>
		void navigate({ ...back, resetScroll: false, replace: true });

	return (
		<RouteDrawer
			title={name?.value ?? m.error_grocery_not_found()}
			lang={name?.language}
			leave={leave}
		>
			{card && (
				<>
					<SpecifyGrocery key={cardId} card={card} onDone={leave} />
					<CardActions card={card} onDone={leave} />
					<AuthorSections record={card} />
				</>
			)}
		</RouteDrawer>
	);
}

function CardActions({
	card,
	onDone,
}: {
	card: ShownGrocery;
	onDone: () => void;
}) {
	const { move, remove } = useGroceryActions();
	const others = useGroceryLists().filter(({ _id }) => _id !== card.listId);
	const run = (change: () => void) => () => {
		change();
		onDone();
	};
	const actions: RecordAction[] = others.flatMap((list) => {
		const name = groceryListName(list);
		return [
			{
				label: m.groceries_move({ list: name }),
				icon: ArrowRight,
				run: run(() => move(card, list._id)),
			},
			{
				label: m.groceries_move_always({ list: name }),
				icon: Pin,
				run: run(() => move(card, list._id, true)),
			},
		];
	});
	if (card.addedAt !== undefined) {
		actions.push({
			label: m.remove(),
			icon: Trash2,
			run: run(() => remove(card)),
		});
	}

	return (
		<div className="flex flex-col items-start gap-2">
			<ActionButtons actions={actions} />
		</div>
	);
}
