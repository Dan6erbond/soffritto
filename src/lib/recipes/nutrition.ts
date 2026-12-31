import { mapValues } from "es-toolkit";
import type { Amount, MeasureRegion } from "#/lib/schemas/common/amount";
import {
	type FoodFields,
	type Nutrition,
	nutritionSchema,
} from "#/lib/schemas/food";
import type { NutritionGapReason } from "#/lib/schemas/recipe";
import { typedKeys } from "#/lib/typed-keys";
import { toGrams } from "#/lib/units";

type CountedFood = Pick<FoodFields, "nutrition" | "gramsPerMl" | "measures">;

const values = typedKeys(nutritionSchema.shape);

/** Why the nutrition of a line can't be counted. Undefined if it can, or makes no difference. */
function gapOf(
	{ nutrition }: CountedFood,
	amount: Amount | undefined,
	grams: number | undefined,
): NutritionGapReason | undefined {
	if (!nutrition) return "nutrition";
	// Nobody has to weigh salt or water.
	if (values.every((value) => nutrition[value] === 0)) return undefined;
	if (!amount) return "amount";
	if (grams === undefined) return "weight";
	return values.some((value) => nutrition[value] === undefined)
		? "nutrition"
		: undefined;
}

/** Adds up what is known, and says which foods are missing in it, and why. */
export function addUpNutrition<Food extends CountedFood>(
	lines: { ingredient: Food; amount?: Amount }[],
	region: MeasureRegion,
) {
	const total: Nutrition = {};
	const gaps: { ingredient: Food; reason: NutritionGapReason }[] = [];
	for (const { ingredient, amount } of lines) {
		const grams = amount && toGrams(amount, ingredient, region);
		const reason = gapOf(ingredient, amount, grams);
		if (reason) gaps.push({ ingredient, reason });
		for (const value of values) {
			const per100 = ingredient.nutrition?.[value];
			if (per100 === undefined) continue;
			total[value] = (total[value] ?? 0) + ((grams ?? 0) * per100) / 100;
		}
	}
	return { total, gaps };
}

export const divideNutrition = (nutrition: Nutrition, by: number): Nutrition =>
	mapValues(nutrition, (value) => value && value / by);
