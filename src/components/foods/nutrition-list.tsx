import { ValueList } from "#/components/value-list";
import { formatNumber } from "#/lib/format-number";
import type { Nutrition } from "#/lib/schemas/food";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";

const labels: Record<keyof Nutrition, () => string> = {
	kcal: m.nutrition_kcal,
	protein: m.nutrition_protein,
	fat: m.nutrition_fat,
	carbs: m.nutrition_carbs,
};

/** Only the values that are known. */
export function NutritionList({ nutrition }: { nutrition: Nutrition }) {
	const values = typedKeys(labels).flatMap((key) => {
		const value = nutrition[key];
		return value === undefined
			? []
			: [
					{
						label: labels[key](),
						value: formatNumber(value, { maximumFractionDigits: 1 }),
					},
				];
	});

	return <ValueList values={values} />;
}
