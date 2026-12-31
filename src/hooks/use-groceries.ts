import { convexQuery } from "@convex-dev/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { OptimisticLocalStore } from "convex/browser";
import { generateId } from "#/lib/id";
import type {
	GroceryNeed,
	ListedGroceryList,
	ShownGrocery,
} from "#/lib/schemas/grocery";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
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

const newNeed = (): GroceryNeed => ({ id: generateId() });

/** Everything that people do with the cards. Changes show before the server answers. */
export function useGroceryActions() {
	const workspace = useWorkspace();
	const { _id: workspaceId } = workspace;

	/** Finds a card that is shown somewhere, to show it in its new place. */
	const findCard = (queries: OptimisticLocalStore, clientId: string) =>
		[
			...queries.getAllQueries(api.groceries.listOpen),
			...queries.getAllQueries(api.groceries.listBought),
		]
			.flatMap(({ value }) => value ?? [])
			.find((card) => card.clientId === clientId);

	const mark = useSave(api.groceries.mark, {
		saved: ({ isBought }) =>
			isBought ? m.groceries_bought_one() : m.groceries_added(),
		undo: (args) => args.isBought && { ...args, isBought: false },
		optimistic: (queries, { clientIds, isBought }) => {
			for (const clientId of clientIds) {
				const card = findCard(queries, clientId);
				if (!card) continue;
				const boughtAt = isBought ? Date.now() : undefined;
				showMoved(queries, workspace, { ...card, boughtAt }, isBought);
			}
		},
	});

	const add = useSave(api.groceries.add, {
		saved: m.groceries_added,
		optimistic: (queries, { items }) => {
			for (const { clientId, need } of items) {
				// Only for a card that is used again. A new one needs what the server knows.
				const card = findCard(queries, clientId);
				if (!card) continue;
				const again = {
					...card,
					needs: [need] as GroceryNeed[],
					boughtAt: undefined,
				};
				showMoved(queries, workspace, again, false);
			}
		},
	});

	const update = useSave(api.groceries.update, { saved: m.groceries_moved });
	const remove = useSave(api.groceries.remove, { saved: m.groceries_removed });

	return {
		/** `isUsualList` also puts it there from now on. */
		move: (
			{ clientId }: ShownGrocery,
			listId: ListId,
			isUsualList: boolean = false,
		) => update.mutate({ workspaceId, clientId, listId, isUsualList }),
		remove: ({ clientId }: ShownGrocery) =>
			remove.mutate({ workspaceId, clientId }),
		buy: ({ clientId }: ShownGrocery) =>
			mark.mutate({ workspaceId, clientIds: [clientId], isBought: true }),
		/** For something that was bought and is needed again, without its old amounts. */
		putBack: ({ clientId, item, details, listId }: ShownGrocery) =>
			add.mutate({
				workspaceId,
				items: [{ clientId, item, details, listId, need: newNeed() }],
			}),
		addNamed: (name: string, listId: ListId) =>
			add.mutateAsync({
				workspaceId,
				items: [
					{
						clientId: generateId(),
						item: { name },
						details: [],
						listId,
						need: newNeed(),
					},
				],
			}),
	};
}
