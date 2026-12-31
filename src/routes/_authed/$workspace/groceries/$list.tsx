import {
	createFileRoute,
	Link,
	notFound,
	Outlet,
} from "@tanstack/react-router";
import { groupBy } from "es-toolkit";
import { ShoppingBasket } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { GroceryShelf } from "#/components/groceries/grocery-shelf";
import { QuickAdd } from "#/components/groceries/quick-add";
import { Page } from "#/components/page";
import { buttonVariants } from "#/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import {
	boughtGroceriesQuery,
	groceryListsQuery,
	openGroceriesQuery,
	useGroceries,
	useGroceryActions,
	useGroceryLists,
} from "#/hooks/use-groceries";
import { useWorkspace } from "#/hooks/use-workspace";
import { groceryListName } from "#/lib/groceries/list-name";
import {
	groceryCategoryIcons,
	groceryCategoryLabels,
	orderGroceryCategories,
} from "#/lib/grocery-categories";
import { groceryListLink } from "#/lib/links";
import type { ListedGroceryList } from "#/lib/schemas/grocery";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/groceries/$list")({
	loader: async ({ context: { queryClient, workspace }, params }) => {
		const lists = await queryClient.ensureQueryData(
			groceryListsQuery(workspace),
		);
		const list = lists.find(({ _id }) => _id === params.list);
		if (!list) throw notFound();
		await Promise.all([
			queryClient.ensureQueryData(openGroceriesQuery(workspace)),
			queryClient.ensureQueryData(boughtGroceriesQuery(workspace, list._id)),
		]);
		return { crumb: groceryListName(list), list };
	},
	component: Groceries,
});

function Groceries() {
	const loaded = Route.useLoaderData().list;
	const lists = useGroceryLists();
	const list = lists.find(({ _id }) => _id === loaded._id) ?? loaded;

	return (
		<Page title={groceryListName(list)}>
			{lists.length > 1 && <ListTabs lists={lists} />}
			<QuickAdd key={list._id} list={list} />
			<Shelves list={list} />
			<Outlet />
		</Page>
	);
}

/** For changing between lists on a phone, where the sidebar is closed. */
function ListTabs({ lists }: { lists: ListedGroceryList[] }) {
	const workspace = useWorkspace();
	return (
		<nav
			aria-label={m.groceries_lists()}
			className="flex gap-2 overflow-x-auto"
		>
			{lists.map((list) => (
				<Link
					key={list._id}
					{...groceryListLink(workspace, list)}
					className={buttonVariants({
						variant: "outline",
						className:
							"data-active:bg-accent data-active:text-accent-foreground",
					})}
					activeProps={{ "data-active": true }}
				>
					{groceryListName(list)}
				</Link>
			))}
		</nav>
	);
}

function Shelves({ list }: { list: ListedGroceryList }) {
	const workspace = useWorkspace();
	const { open, bought } = useGroceries(list._id);
	const { buy, putBack } = useGroceryActions();
	const byCategory = groupBy(open, ({ category }) => category);
	const categories = orderGroceryCategories(
		list.categoryOrder ?? workspace.categoryOrder,
	);

	return (
		<>
			{open.length === 0 && (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<ShoppingBasket />
						</EmptyMedia>
						<EmptyTitle>{m.groceries_none()}</EmptyTitle>
						<EmptyDescription>{m.groceries_none_hint()}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}
			{categories.map((category) => {
				const cards = byCategory[category];
				if (!cards) return null;
				return (
					<GroceryShelf
						key={category}
						title={
							<>
								<MappedIcon icons={groceryCategoryIcons} value={category} />
								{groceryCategoryLabels[category]()}
							</>
						}
						cards={cards}
						onTap={buy}
					/>
				);
			})}
			{bought.length > 0 && (
				<GroceryShelf
					title={m.groceries_bought()}
					cards={bought}
					onTap={putBack}
				/>
			)}
		</>
	);
}
