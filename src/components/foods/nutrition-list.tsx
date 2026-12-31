import type { Nutrition } from "#/lib/schemas/food";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";

const labels: Record<keyof Nutrition, () => string> = {
	kcal: m.nutrition_kcal,
	protein: m.nutrition_protein,
	fat: m.nutrition_fat,
	carbs: m.nutrition_carbs,
};

/** Only the values that are known. */
export function NutritionList({ nutrition }: { nutrition: Nutrition }) {
	const format = new Intl.NumberFormat(getLocale(), {
		maximumFractionDigits: 1,
	});
	const known = (Object.keys(labels) as (keyof Nutrition)[]).flatMap((key) => {
		const value = nutrition[key];
		return value === undefined ? [] : [{ key, value }];
	});

	return (
		<dl className="grid grid-cols-2 gap-2">
			{known.map(({ key, value }) => (
				<div key={key} className="rounded-lg bg-muted px-3 py-2">
					<dt className="text-xs text-muted-foreground">{labels[key]()}</dt>
					<dd className="text-base font-medium">{format.format(value)}</dd>
				</div>
			))}
		</dl>
	);
}
