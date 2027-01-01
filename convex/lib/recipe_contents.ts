import { keyBy } from "es-toolkit";
import { timesFor } from "#/lib/recipes/as-food";
import type { MeasureRegion } from "#/lib/schemas/common/amount";
import type { RecipeLine } from "#/lib/schemas/recipe";
import type { Doc } from "../_generated/dataModel";
import type { Reader } from "./context";
import { ingredientsOf, recipesIn } from "./recipe_uses";

/** An ingredient that a recipe takes, also through the recipes in it. */
interface ResolvedLine extends Pick<RecipeLine, "amount" | "isOptional"> {
	ingredient: Doc<"ingredients">;
}

/**
 * Follows a recipe down to its ingredients, with their amounts for what it takes of the
 * recipes in it. Where nobody can know how much that is, the recipe is in `unclear`, and
 * its ingredients are left out.
 */
export async function resolveLines(
	ctx: Reader,
	recipe: Pick<Doc<"recipes">, "lines">,
	region: MeasureRegion,
): Promise<{ lines: ResolvedLine[]; unclear: Doc<"recipes">[] }> {
	const ingredients = keyBy(await ingredientsOf(ctx, recipe), (i) => i._id);
	const recipes = keyBy(await recipesIn(ctx, recipe), (r) => r._id);
	const lines: ResolvedLine[] = [];
	const unclear: Doc<"recipes">[] = [];

	for (const { item, amount, isOptional } of recipe.lines) {
		if ("ingredientId" in item) {
			const ingredient = ingredients[item.ingredientId];
			if (ingredient) lines.push({ ingredient, amount, isOptional });
			continue;
		}
		const part = recipes[item.recipeId];
		if (!part) continue;
		const times = amount && timesFor(amount, part, region);
		if (times === undefined) {
			unclear.push(part);
			continue;
		}
		const inside = await resolveLines(ctx, part, region);
		unclear.push(...inside.unclear);
		for (const line of inside.lines) {
			lines.push({
				...line,
				amount: line.amount && {
					...line.amount,
					value: line.amount.value * times,
				},
				isOptional: isOptional || line.isOptional,
			});
		}
	}
	return { lines, unclear };
}
