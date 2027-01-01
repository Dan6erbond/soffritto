import { createFileRoute } from "@tanstack/react-router";
import { GroceryDrawer } from "#/components/groceries/grocery-drawer";
import { useWorkspace } from "#/hooks/use-workspace";
import { addGroceriesLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute(
	"/_authed/$workspace/groceries/$list/add/$card",
)({
	loader: () => ({ crumb: m.groceries_details() }),
	component: AddedGrocery,
});

/** Opens over the sheet that adds things, and goes back to it. */
function AddedGrocery() {
	const { list, card } = Route.useParams();
	return (
		<GroceryDrawer
			listId={list}
			cardId={card}
			back={addGroceriesLink(useWorkspace(), { _id: list })}
		/>
	);
}
