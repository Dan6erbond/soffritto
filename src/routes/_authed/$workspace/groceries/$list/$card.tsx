import { createFileRoute } from "@tanstack/react-router";
import { GroceryDrawer } from "#/components/groceries/grocery-drawer";
import { useWorkspace } from "#/hooks/use-workspace";
import { groceryListLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute(
	"/_authed/$workspace/groceries/$list/$card",
)({
	loader: () => ({ crumb: m.groceries_details() }),
	component: GroceryDetails,
});

function GroceryDetails() {
	const { list, card } = Route.useParams();
	return (
		<GroceryDrawer
			listId={list}
			cardId={card}
			back={groceryListLink(useWorkspace(), { _id: list })}
		/>
	);
}
