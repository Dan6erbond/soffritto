import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { History, Pencil } from "lucide-react";
import { z } from "zod";
import { ActionButtons } from "#/components/action-buttons";
import { Page } from "#/components/page";
import { RecipeView } from "#/components/recipes/recipe-view";
import { useRecipeActions } from "#/components/recipes/use-recipe-actions";
import { UsedInRecipes } from "#/components/recipes/used-in-recipes";
import { buttonVariants } from "#/components/ui/button";
import { useLocalized } from "#/hooks/use-localized";
import { useRecipe } from "#/hooks/use-recipe";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, editRecipeLink, recipeHistoryLink } from "#/lib/links";
import { recipeFieldsSchema } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/recipes/$id/_page")({
	validateSearch: z.object({
		/** To cook for more or fewer than the recipe is written for. */
		servings: recipeFieldsSchema.shape.servings.optional().catch(undefined),
		/** The attached file that is open. */
		fileId: z.string().optional().catch(undefined),
	}),
	component: ShowRecipe,
});

function ShowRecipe() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const { servings } = Route.useSearch();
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
					<Link
						{...recipeHistoryLink(workspace, recipe)}
						{...behindDrawer}
						className={buttonVariants({ variant: "outline" })}
					>
						<History />
						{m.history()}
					</Link>
					<ActionButtons actions={actions} />
				</div>
			}
		>
			<RecipeView
				recipe={recipe}
				servings={servings}
				opensFiles
				onServingsChange={(next) =>
					navigate({
						search: (search) => ({
							...search,
							servings: next === recipe.servings ? undefined : next,
						}),
						replace: true,
						resetScroll: false,
					})
				}
			/>
			<UsedInRecipes item={{ recipeId: recipe._id }} />
			<Outlet />
		</Page>
	);
}
