import type { Amount, MeasureRegion } from "#/lib/schemas/common/amount";
import type { Localized } from "#/lib/schemas/common/localized";
import type { Measure } from "#/lib/schemas/food";
import type { RecipeSize } from "#/lib/schemas/recipe";
import { convertLike } from "#/lib/units";
import { measureNameOf } from "./measure-words";

/** The measure of a recipe that stands for one of its portions. */
export const PORTION = "portion";

/**
 * A recipe as an ingredient of another one. Its portions are a measure, and weigh what
 * its yield says, so that everything that works with amounts of a food takes it too.
 */
export function recipeAsFood({
	name,
	servings,
	yield: whole,
}: RecipeSize & { name: Localized<string> }): {
	name: Localized<string>;
	measures: Measure[];
} {
	const amount = whole && { ...whole, value: whole.value / servings };
	return {
		name,
		measures: [{ id: PORTION, name: measureNameOf("portion"), amount }],
	};
}

/** The measure that stands for a portion, if this is a recipe and no other food. */
export const portionOf = (measures: Measure[] = []) =>
	measures.find(({ id }) => id === PORTION);

/** How many times someone has to cook a recipe for an amount. Undefined if nobody can know. */
export function timesFor(
	amount: Amount,
	recipe: RecipeSize,
	region: MeasureRegion,
) {
	const portions = convertLike(
		amount,
		{ value: 1, measureId: PORTION },
		recipeAsFood({ ...recipe, name: {} }),
		region,
	);
	return portions && portions.value / recipe.servings;
}
