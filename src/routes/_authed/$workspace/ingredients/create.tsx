import { createFileRoute } from "@tanstack/react-router";
import CreateIngredient from "#/components/ingredients/create-ingredient";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, ingredientLink, ingredientsLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/ingredients/create")({
	loader: () => ({ crumb: m.ingredient_add() }),
	component: CreatePage,
});

function CreatePage() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();

	return (
		<CreateIngredient
			onCreated={(_id) =>
				navigate({
					...ingredientLink(workspace, { _id }),
					...behindDrawer,
					replace: true,
				})
			}
			leave={() =>
				navigate({
					...ingredientsLink(workspace),
					...behindDrawer,
					replace: true,
				})
			}
		/>
	);
}
