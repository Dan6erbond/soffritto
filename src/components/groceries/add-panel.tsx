import type { LinkProps } from "@tanstack/react-router";
import { Check, Plus, Search, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "#/components/ui/input-group";
import { useGroceryActions } from "#/hooks/use-groceries";
import {
	useGrocerySearch,
	useRecentGroceries,
} from "#/hooks/use-grocery-search";
import { useWorkspace } from "#/hooks/use-workspace";
import type { GroceryChoice } from "#/lib/groceries/choices";
import { totalOf } from "#/lib/groceries/total";
import type { ListedGroceryList, ShownGrocery } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";
import { AmountsText } from "./amounts-text";
import { CardGrid } from "./card-grid";
import { DetailsLink } from "./details-link";
import { TapCard } from "./tap-card";

interface AddPanelProps {
	list: ListedGroceryList;
	/** Where the details of a card open from here. */
	detailsLink: (card: ShownGrocery) => LinkProps;
}

/**
 * Finds things to put on a list. A tap adds one, and another tap takes it off again.
 * Before someone types, it shows what the list had last.
 */
export function AddPanel({ list, detailsLink }: AddPanelProps) {
	const [typed, setTyped] = useState("");
	const search = useGrocerySearch(list._id, typed);
	const recent = useRecentGroceries(list._id);
	const { add } = useGroceryActions();

	const toCard = (choice: GroceryChoice, isBest = false) => (
		<ChoiceCard
			key={choice.card?.clientId ?? JSON.stringify(choice.thing.item)}
			listId={list._id}
			choice={choice}
			isBest={isBest}
			detailsLink={detailsLink}
		/>
	);

	return (
		<div className="flex flex-col gap-4 bg-inherit">
			<form
				// Stays there while someone looks through many cards.
				className="sticky top-0 z-10 -mx-4 bg-inherit px-4 pt-1 pb-1 before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-inherit"
				onSubmit={(event) => {
					event.preventDefault();
					setTyped("");
					void search.addTyped();
				}}
			>
				<InputGroup className="h-11">
					<InputGroupInput
						type="search"
						aria-label={m.groceries_quick_add()}
						placeholder={m.groceries_quick_add()}
						autoComplete="off"
						enterKeyHint="done"
						className="[&::-webkit-search-cancel-button]:hidden"
						value={typed}
						onChange={({ target }) => setTyped(target.value)}
						// Whoever comes back for the next thing doesn't have to delete the last one.
						onFocus={({ target }) => target.select()}
					/>
					<InputGroupAddon>
						<Search />
					</InputGroupAddon>
					{typed && (
						<InputGroupAddon align="inline-end">
							<IconTooltip label={m.clear_search()}>
								<InputGroupButton size="icon-sm" onClick={() => setTyped("")}>
									<X />
								</InputGroupButton>
							</IconTooltip>
						</InputGroupAddon>
					)}
				</InputGroup>
			</form>
			{search.text ? (
				<>
					{(search.choices.length > 0 || search.isNew) && (
						<CardGrid title={m.groceries_found()}>
							{search.choices.map((choice, index) =>
								toCard(choice, index === 0 && search.best !== undefined),
							)}
							{search.isNew && (
								<li>
									<NewCard name={search.text} onTap={search.addNew} />
								</li>
							)}
						</CardGrid>
					)}
					{search.foods.length > 0 && (
						<CardGrid title={m.foods_starter()}>
							{search.foods.map(({ food, wanted }) => (
								<li key={food._id}>
									<TapCard
										thing={food}
										details={wanted.details}
										isPressed={false}
										onTap={() =>
											add({
												listId: list._id,
												item: { foodId: food._id },
												...wanted,
											})
										}
									/>
								</li>
							))}
						</CardGrid>
					)}
					{search.isSearching && search.choices.length === 0 && (
						<Hint>{m.searching()}</Hint>
					)}
				</>
			) : recent.length > 0 ? (
				<CardGrid title={m.groceries_bought()}>
					{recent.map((card) =>
						toCard({ thing: card, card, wanted: { details: card.details } }),
					)}
				</CardGrid>
			) : (
				<Hint>{m.groceries_add_hint()}</Hint>
			)}
		</div>
	);
}

const Hint = ({ children }: { children: ReactNode }) => (
	<p className="text-sm text-muted-foreground">{children}</p>
);

function ChoiceCard({
	listId,
	choice: { thing, card, wanted },
	isBest,
	detailsLink,
}: {
	listId: ListedGroceryList["_id"];
	choice: GroceryChoice;
	/** What Enter adds. */
	isBest: boolean;
} & Pick<AddPanelProps, "detailsLink">) {
	const { add, putBack, remove } = useGroceryActions();
	const { measureRegion } = useWorkspace();
	const isOnList = card?.addedAt !== undefined;
	const amounts = card
		? isOnList
			? totalOf(card.needs, card, card.parts, measureRegion)
			: []
		: wanted.amount
			? [wanted.amount]
			: [];

	return (
		<li className="relative">
			<TapCard
				thing={thing}
				details={card?.details ?? wanted.details}
				isPressed={isOnList}
				onTap={() => {
					if (!card) add({ listId, item: thing.item, ...wanted });
					else if (isOnList) remove(card);
					else putBack(card);
				}}
				className={
					isOnList
						? "border-primary bg-primary/10"
						: isBest
							? "border-ring"
							: undefined
				}
			>
				{amounts.length > 0 && (
					<span className="text-sm">
						<AmountsText amounts={amounts} measures={thing.measures} />
					</span>
				)}
				{isOnList && (
					<Check aria-hidden className="absolute top-2 left-2 text-primary" />
				)}
			</TapCard>
			{card && isOnList && <DetailsLink card={card} link={detailsLink(card)} />}
		</li>
	);
}

function NewCard({ name, onTap }: { name: string; onTap: () => void }) {
	return (
		<button
			type="button"
			onClick={onTap}
			className="flex h-full min-h-28 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-2 py-3 text-center outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
		>
			<Plus aria-hidden className="size-8 text-primary" />
			<span className="text-sm font-medium wrap-anywhere">
				{m.groceries_add_new({ name })}
			</span>
		</button>
	);
}
