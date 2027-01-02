import { convexQuery } from "@convex-dev/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { chunk } from "es-toolkit";
import { recipeAsFood } from "#/lib/recipes/as-food";
import type { MatchedItem } from "#/lib/recipes/typed-line";
import type { Language } from "#/lib/schemas/common/localized";
import type { MatchedFood } from "#/lib/schemas/ingredient";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

/** How many names one query looks for. */
const NAMES_AT_ONCE = 50;

/** Looks up names in batches. `find` returns one result for each name, in their order. */
async function findNames<Match>(
	names: string[],
	find: (names: string[]) => Promise<Match[]>,
) {
	const found = await Promise.all(chunk(names, NAMES_AT_ONCE).map(find));
	return new Map(found.flat().map((match, index) => [names[index], match]));
}

/**
 * Finds the ingredients of the workspace that go by some names, also in the plural, and
 * the recipes that have them as their title. An ingredient goes first.
 */
export function useItemMatches(except: string | undefined) {
	const { _id: workspaceId } = useWorkspace();
	const queryClient = useQueryClient();

	return (names: string[]) =>
		findNames(names, async (names) => {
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
		});
}

/** Finds the starter foods for names that nothing in the workspace has. */
export function useFoodMatches() {
	const { _id: workspaceId } = useWorkspace();
	const queryClient = useQueryClient();

	return (names: string[], language: Language) =>
		findNames(names, async (names): Promise<(MatchedFood | undefined)[]> => {
			const foods = await queryClient.fetchQuery(
				convexQuery(api.ingredients.matchFoods, {
					workspaceId,
					names,
					language,
				}),
			);
			return foods.map((food) => food ?? undefined);
		});
}
