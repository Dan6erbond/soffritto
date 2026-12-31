import { convexQuery } from "@convex-dev/react-query";
import {
	keepPreviousData,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { uniqBy } from "es-toolkit";
import { useState } from "react";
import { useDebounceValue } from "usehooks-ts";
import { foldText } from "#/lib/fold-text";
import { bestThing, choicesFor } from "#/lib/groceries/choices";
import { readGrocery } from "#/lib/groceries/typed";
import type { ListedGroceryList, PickedGrocery } from "#/lib/schemas/grocery";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import { useGroceries, useGroceryActions } from "./use-groceries";
import { useLocalized } from "./use-localized";
import { useSuggestedFoods } from "./use-suggested-foods";
import { useWorkspace } from "./use-workspace";

type ListId = ListedGroceryList["_id"];

const MAX_LENGTH = 100;

/**
 * What the list had before, and what comes onto it meanwhile, the latest first. A card
 * stays in its place when it's tapped, so that none moves away under a thumb.
 */
export function useRecentGroceries(listId: ListId) {
	const { open, bought } = useGroceries(listId);
	const [openBefore] = useState(
		() => new Set(open.map(({ clientId }) => clientId)),
	);
	const [order, setOrder] = useState(() =>
		bought.map(({ clientId }) => clientId),
	);
	const cards = [...open, ...bought];
	const added = cards
		.filter(
			({ clientId, addedAt }) =>
				!order.includes(clientId) &&
				(addedAt === undefined || !openBefore.has(clientId)),
		)
		.map(({ clientId }) => clientId);
	if (added.length > 0) setOrder([...added, ...order]);
	return order.flatMap(
		(id) => cards.find(({ clientId }) => clientId === id) ?? [],
	);
}

/** What fits the text that someone types, to put it on a list. */
export function useGrocerySearch(listId: ListId, typed: string) {
	const { _id: workspaceId } = useWorkspace();
	const queryClient = useQueryClient();
	const localize = useLocalized();
	const { open, bought } = useGroceries(listId);
	const { add } = useGroceryActions();
	const nameOf = ({ name }: Pick<PickedGrocery, "name">) =>
		localize(name)?.value ?? "";

	const read = readGrocery(typed, getLocale());
	const text = read.name.slice(0, MAX_LENGTH);
	const [searched] = useDebounceValue(text, 150);
	const searchQuery = (text: string) =>
		convexQuery(api.groceries.search, { workspaceId, listId, text });
	const { data, isPlaceholderData } = useQuery({
		...searchQuery(searched),
		enabled: searched !== "",
		placeholderData: keepPreviousData,
	});
	const { foods, isSearching: isSearchingFoods } = useSuggestedFoods(text);

	const isSearching =
		text !== "" && (!data || isPlaceholderData || searched !== text);
	const things = (data?.things ?? []).filter(
		// What was found for the text before can still fit.
		(thing) => !isSearching || foldText(nameOf(thing)).includes(foldText(text)),
	);
	// The live cards know first what was just tapped.
	const cards = uniqBy(
		[...open, ...bought, ...(data?.cards ?? [])],
		({ clientId }) => clientId,
	);
	const wanted = foldText(text);
	const isKnown = [...things, ...foods].some(
		(thing) => foldText(nameOf(thing)) === wanted,
	);

	/** Adds what someone typed before pressing Enter, however fast that was. */
	async function addTyped() {
		if (!text) return;
		const found = await queryClient.fetchQuery(searchQuery(text));
		const thing = bestThing(found.things, text, nameOf);
		if (thing)
			return add({ listId, item: thing.item, ...read.specifyFor(thing) });
		const food = bestThing(
			await queryClient.fetchQuery(
				convexQuery(api.ingredients.suggestFoods, { workspaceId, text }),
			),
			text,
			nameOf,
			{ onlyExact: true },
		);
		if (food) {
			const item = { foodId: food._id };
			return add({ listId, item, ...read.specifyFor(food) });
		}
		addNew();
	}

	const addNew = () =>
		add({ listId, item: { name: text }, ...read.specifyFor({}) });

	return {
		text,
		choices: text ? choicesFor(read, { things, cards }, nameOf) : [],
		best: bestThing(things, text, nameOf),
		foods: foods.map((food) => ({ food, wanted: read.specifyFor(food) })),
		isSearching: isSearching || isSearchingFoods,
		/** Offers what was typed as something new. */
		isNew: text !== "" && !isSearching && !isSearchingFoods && !isKnown,
		addTyped,
		addNew,
	};
}
