import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AddPanel } from "#/components/groceries/add-panel";
import { RouteDrawer } from "#/components/route-drawer";
import { useGroceryLists } from "#/hooks/use-groceries";
import { useWorkspace } from "#/hooks/use-workspace";
import { groceryListName } from "#/lib/groceries/list-name";
import { addedGroceryLink, groceryListLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/groceries/$list/add")(
	{
		loader: () => ({ crumb: m.groceries_add() }),
		component: AddGroceries,
	},
);

/** For a phone. Where there's room, the same panel is always next to the list. */
function AddGroceries() {
	const params = Route.useParams();
	const navigate = Route.useNavigate();
	const workspace = useWorkspace();
	const list = useGroceryLists().find(({ _id }) => _id === params.list);

	return (
		<RouteDrawer
			side="bottom"
			title={
				list
					? m.groceries_add_to({ list: groceryListName(list) })
					: m.groceries_add()
			}
			leave={() =>
				void navigate({
					...groceryListLink(workspace, { _id: params.list }),
					resetScroll: false,
				})
			}
		>
			{list && (
				<AddPanel
					list={list}
					detailsLink={(card) => addedGroceryLink(workspace, card)}
				/>
			)}
			<Outlet />
		</RouteDrawer>
	);
}
