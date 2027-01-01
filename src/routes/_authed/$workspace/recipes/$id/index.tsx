import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { ActionButtons } from "#/components/action-buttons";
import { Page } from "#/components/page";
import { RecipeView } from "#/components/recipes/recipe-view";
import { useRecipeActions } from "#/components/recipes/use-recipe-actions";
import { UsedInRecipes } from "#/components/recipes/used-in-recipes";
import { buttonVariants } from "#/components/ui/button";
import { useLocalized } from "#/hooks/use-localized";
import { useRecipe } from "#/hooks/use-recipe";
import { useWorkspace } from "#/hooks/use-workspace";
import { editRecipeLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/recipes/$id/")({
	component: ShowRecipe,
});

function ShowRecipe() {
	const workspace = useWorkspace();
	const recipe = useRecipe(Route.useParams().id);
	const title = useLocalized()(recipe.title);
	const actions = useRecipeActions(recipe);

	return (
		<Page
			wide
			title={title?.value ?? ""}
			lang={title?.language}
			actions={
				<div className="flex flex-wrap gap-2">
					<Link
						{...editRecipeLink(workspace, recipe)}
						className={buttonVariants()}
					>
						<Pencil />
						{m.edit()}
					</Link>
					<ActionButtons actions={actions} />
				</div>
			}
		>
			<RecipeView recipe={recipe} />
			<UsedInRecipes item={{ recipeId: recipe._id }} />
		</Page>
	);
}
