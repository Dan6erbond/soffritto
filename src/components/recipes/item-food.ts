import { convexQuery } from "@convex-dev/react-query";
import type { FunctionReturnType } from "convex/server";
import { recipeAsFood } from "#/lib/recipes/as-food";
import type { EntityRef } from "#/lib/schemas/entity";
import type { PreviewedIngredient } from "#/lib/schemas/ingredient";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";

type PreviewedRecipe = FunctionReturnType<typeof api.recipes.preview>;

/** What is known about an ingredient, or a recipe, that a line takes. */
export const itemQuery = (
	{ _id: workspaceId }: Pick<MemberWorkspace, "_id">,
	{ kind, id }: EntityRef,
) =>
	convexQuery(
		// Both take the same arguments.
		(kind === "recipe"
			? api.recipes.preview
			: api.ingredients.preview) as typeof api.ingredients.preview,
		{ workspaceId, id },
	);

/** The food in the result of `itemQuery`. */
export const foodOfItem = (
	{ kind }: Pick<EntityRef, "kind">,
	found: PreviewedIngredient | null | undefined,
) =>
	kind === "recipe" && found
		? recipeAsFood(found as unknown as NonNullable<PreviewedRecipe>)
		: found;
