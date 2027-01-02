import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { ActionButtons } from "#/components/action-buttons";
import { IngredientView } from "#/components/ingredients/ingredient-view";
import { useIngredientActions } from "#/components/ingredients/use-ingredient-actions";
import { UsedInRecipes } from "#/components/recipes/used-in-recipes";
import { buttonVariants } from "#/components/ui/button";
import { useIngredient } from "#/hooks/use-ingredient";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, editIngredientLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/ingredients/$id/")({
	component: ShowIngredient,
});

function ShowIngredient() {
	const workspace = useWorkspace();
	const ingredient = useIngredient(Route.useParams().id);

	return (
		<>
			<IngredientView ingredient={ingredient} />
			<UsedInRecipes item={{ ingredientId: ingredient._id }} />
			<div className="mt-auto flex flex-wrap gap-2">
				<Link
					{...editIngredientLink(workspace, ingredient)}
					{...behindDrawer}
					className={buttonVariants()}
				>
					<Pencil />
					{m.edit()}
				</Link>
				<ActionButtons actions={useIngredientActions(ingredient)} />
			</div>
		</>
	);
}
