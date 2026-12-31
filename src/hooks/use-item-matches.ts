import { convexQuery } from "@convex-dev/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { chunk } from "es-toolkit";
import { recipeAsFood } from "#/lib/recipes/as-food";
import type { MatchedItem } from "#/lib/recipes/typed-line";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

/** How many names one query looks for. */
const NAMES_AT_ONCE = 50;

/**
 * Finds the ingredients of the workspace that go by some names, also in the plural, and
 * the recipes that have them as their title. An ingredient goes first.
 */
export function useItemMatches(except: string | undefined) {
	const { _id: workspaceId } = useWorkspace();
	const queryClient = useQueryClient();

	return async (names: string[]) => {
		const found = await Promise.all(
			chunk(names, NAMES_AT_ONCE).map(async (names) => {
				const args = { workspaceId, names };
				const [ingredients, recipes] = await Promise.all([
					queryClient.fetchQuery(convexQuery(api.ingredients.match, args)),
					queryClient.fetchQuery(convexQuery(api.recipes.match, args)),
				]);
				return names.map((_, index): MatchedItem | undefined => {
					const ingredient = ingredients[index];
					if (ingredient) return { kind: "ingredient", ...ingredient };
					const recipe = recipes[index];
					if (!recipe || recipe._id === except) return undefined;
					const { _id } = recipe;
					return { kind: "recipe", _id, ...recipeAsFood(recipe) };
				});
			}),
		);
		return new Map(found.flat().map((match, index) => [names[index], match]));
	};
}
