import { convexQuery } from "@convex-dev/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { OptimisticLocalStore, OptimisticUpdate } from "convex/browser";
import type { FunctionArgs } from "convex/server";
import { isEqual } from "es-toolkit";
import { newNeed } from "#/lib/groceries/needs";
import type { Specification } from "#/lib/groceries/typed";
import { generateId } from "#/lib/id";
import type {
	AddGrocery,
	GroceryNeed,
	ListedGroceryList,
	ShownGrocery,
} from "#/lib/schemas/grocery";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { useMe } from "./use-me";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

type Workspace = Pick<MemberWorkspace, "_id">;
type ListId = ListedGroceryList["_id"];

export const groceryListsQuery = ({ _id: workspaceId }: Workspace) =>
	convexQuery(api.groceryLists.list, { workspaceId });

export const openGroceriesQuery = ({ _id: workspaceId }: Workspace) =>
	convexQuery(api.groceries.listOpen, { workspaceId });

export const boughtGroceriesQuery = (
	{ _id: workspaceId }: Workspace,
	listId: ListId,
) => convexQuery(api.groceries.listBought, { workspaceId, listId });

/** The lists of the open workspace, live. The first one is the default. */
export function useGroceryLists() {
	return useQuery(groceryListsQuery(useWorkspace())).data ?? [];
}

/** How many things are open on each list, live. */
export function useOpenCounts() {
	const { _id: workspaceId } = useWorkspace();
	const { data = [] } = useQuery(
		convexQuery(api.groceries.openCounts, { workspaceId }),
	);
	return new Map(data.map(({ listId, count }) => [listId, count]));
}

/** What is on a list, live. The page of the list has loaded it already. */
export function useGroceries(listId: ListId) {
	const workspace = useWorkspace();
	const { data: open } = useSuspenseQuery(openGroceriesQuery(workspace));
	const { data: bought } = useSuspenseQuery(
		boughtGroceriesQuery(workspace, listId),
	);
	return { open: open.filter((card) => card.listId === listId), bought };
}

/** Moves a card between what is open and what was bought, before the server answers. */
function showMoved(
	queries: OptimisticLocalStore,
	{ _id: workspaceId }: Workspace,
	card: ShownGrocery,
	isBought: boolean,
) {
	const { listId } = card;
	const move = (cards: ShownGrocery[], isIn: boolean) => {
		const others = cards.filter(({ clientId }) => clientId !== card.clientId);
		return isIn ? [card, ...others] : others;
	};
	const { listBought, listOpen } = api.groceries;
	const open = queries.getQuery(listOpen, { workspaceId });
	if (open) {
		queries.setQuery(listOpen, { workspaceId }, move(open, !isBought));
	}
	const bought = queries.getQuery(listBought, { workspaceId, listId });
	if (bought) {
		queries.setQuery(
			listBought,
			{ workspaceId, listId },
			move(bought, isBought),
		);
	}
}

type NewCard = Pick<AddGrocery, "item" | "listId"> & Specification;

/** Everything that people do with the cards. Changes show before the server answers. */
export function useGroceryActions() {
	const workspace = useWorkspace();
	const { _id: workspaceId } = workspace;
	const me = useMe();

	/** Finds a card that is shown somewhere, to show it in its new place. */
	const findCard = (queries: OptimisticLocalStore, clientId: string) =>
		[api.groceries.listOpen, api.groceries.listBought]
			.flatMap((query) => queries.getAllQueries(query))
			.flatMap(({ value }) => value ?? [])
			.concat(
				queries
					.getAllQueries(api.groceries.search)
					.flatMap(({ value }) => value?.cards ?? []),
			)
			.find((card) => card.clientId === clientId);

	/** The card for something that was just picked, unless only the server knows it. */
	const newCard = (
		queries: OptimisticLocalStore,
		{ clientId, item, details, listId, need }: AddGrocery,
	): ShownGrocery | undefined => {
		const thing = queries
			.getAllQueries(api.groceries.search)
			.flatMap(({ value }) => value?.things ?? [])
			.find((thing) => isEqual(thing.item, item));
		if (!thing || !listId) return undefined;
		const now = { by: me, at: Date.now() };
		return {
			...thing,
			clientId,
			listId,
			details,
			needs: [need],
			created: now,
			updated: now,
			recipes: [],
			parts: [],
		};
	};

	const showMarked: OptimisticUpdate<
		FunctionArgs<typeof api.groceries.mark>
	> = (queries, { clientIds, isBought }) => {
		for (const clientId of clientIds) {
			const card = findCard(queries, clientId);
			if (!card) continue;
			const addedAt = isBought ? undefined : Date.now();
			showMoved(queries, workspace, { ...card, addedAt }, isBought);
		}
	};
	const undoMarked = (args: FunctionArgs<typeof api.groceries.mark>) =>
		args.isBought && { ...args, isBought: false };

	const mark = useSave(api.groceries.mark, {
		saved: ({ isBought }) =>
			isBought ? m.groceries_bought_one() : m.groceries_added(),
		undo: undoMarked,
		optimistic: showMarked,
	});
	const remove = useSave(api.groceries.mark, {
		saved: ({ isBought }) =>
			isBought ? m.groceries_removed() : m.groceries_added(),
		undo: undoMarked,
		optimistic: showMarked,
	});

	const add = useSave(api.groceries.add, {
		// The card shows it, and people add one thing after the other.
		saved: () => undefined,
		optimistic: (queries, { items }) => {
			for (const added of items as AddGrocery[]) {
				const known = findCard(queries, added.clientId);
				const card = known
					? { ...known, needs: [added.need] }
					: newCard(queries, added);
				// Anything else needs what only the server knows.
				if (!card) continue;
				const again = { ...card, addedAt: Date.now() };
				showMoved(queries, workspace, again, false);
			}
		},
	});

	const update = useSave(api.groceries.update, {
		saved: ({ listId }) => (listId ? m.groceries_moved() : m.saved()),
		optimistic: (queries, { clientId, details, needs }) => {
			const card = findCard(queries, clientId);
			if (!card) return;
			const changed = {
				...card,
				details: details ?? card.details,
				needs: (needs as GroceryNeed[] | undefined) ?? card.needs,
			};
			showMoved(queries, workspace, changed, card.addedAt === undefined);
		},
	});

	return {
		/** `isUsualList` also puts it there from now on. */
		move: (
			{ clientId }: ShownGrocery,
			listId: ListId,
			isUsualList: boolean = false,
		) => update.mutate({ workspaceId, clientId, listId, isUsualList }),
		specify: (
			{ clientId }: ShownGrocery,
			changes: Partial<Pick<ShownGrocery, "details" | "needs">>,
		) => update.mutate({ workspaceId, clientId, ...changes }),
		remove: ({ clientId }: ShownGrocery) =>
			remove.mutate({ workspaceId, clientIds: [clientId], isBought: true }),
		buy: ({ clientId }: ShownGrocery) =>
			mark.mutate({ workspaceId, clientIds: [clientId], isBought: true }),
		/** For something that was bought and is needed again, without its old amounts. */
		putBack: ({ clientId, item, details, listId }: ShownGrocery) =>
			add.mutate({
				workspaceId,
				items: [{ clientId, item, details, listId, need: newNeed() }],
			}),
		add: ({ amount, ...card }: NewCard) =>
			add.mutate({
				workspaceId,
				items: [{ ...card, clientId: generateId(), need: newNeed(amount) }],
			}),
	};
}
