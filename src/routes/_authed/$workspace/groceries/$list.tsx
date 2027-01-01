import {
	createFileRoute,
	Link,
	notFound,
	Outlet,
} from "@tanstack/react-router";
import { groupBy } from "es-toolkit";
import { Plus, ShoppingBasket } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { AddPanel } from "#/components/groceries/add-panel";
import { GroceryShelf } from "#/components/groceries/grocery-shelf";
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
import { addGroceriesLink, groceryLink, groceryListLink } from "#/lib/links";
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
	const workspace = useWorkspace();
	const loaded = Route.useLoaderData().list;
	const lists = useGroceryLists();
	const list = lists.find(({ _id }) => _id === loaded._id) ?? loaded;

	return (
		<Page title={groceryListName(list)} wide>
			{lists.length > 1 && <ListTabs lists={lists} />}
			<div className="@container">
				<div className="flex items-start gap-8">
					<section
						aria-label={groceryListName(list)}
						// On a phone, it fills the screen, so that the button is where the thumb is.
						className="flex min-h-[calc(100dvh-15rem)] min-w-0 flex-1 flex-col gap-6 @3xl:min-h-0"
					>
						<Shelves list={list} />
						<Link
							{...addGroceriesLink(workspace, list)}
							resetScroll={false}
							className={buttonVariants({
								size: "lg",
								className:
									"sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 mt-auto h-12 rounded-full shadow-lg md:bottom-4 @3xl:hidden",
							})}
						>
							<Plus />
							{m.groceries_quick_add()}
						</Link>
					</section>
					<aside
						aria-label={m.groceries_add()}
						className="sticky top-6 hidden max-h-[calc(100dvh-6rem)] w-88 shrink-0 overflow-y-auto rounded-xl border bg-card p-4 @3xl:block"
					>
						<AddPanel
							key={list._id}
							list={list}
							detailsLink={(card) => groceryLink(workspace, card)}
						/>
					</aside>
				</div>
			</div>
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
				// The panel shows them too, where there's room for it.
				<div className="@3xl:hidden">
					<GroceryShelf
						title={m.groceries_bought()}
						cards={bought}
						onTap={putBack}
					/>
				</div>
			)}
		</>
	);
}
