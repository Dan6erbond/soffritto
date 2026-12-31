import { mapValues } from "es-toolkit";
import { useState } from "react";
import { Section } from "#/components/section";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useLocalized } from "#/hooks/use-localized";
import { formatNumber } from "#/lib/format-number";
import type { FoodFields } from "#/lib/schemas/food";
import { toGrams } from "#/lib/units";
import { m } from "#/paraglide/messages";
import { NutritionList } from "./nutrition-list";

const PER_100_G = "100g";

/** The nutrition of 100 g, or of one of the measures whose weight is known. */
export function FoodNutrition({
	food,
}: {
	food: Pick<FoodFields, "nutrition" | "gramsPerMl" | "measures">;
}) {
	const localize = useLocalized();
	const [picked, setPicked] = useState(PER_100_G);
	const { nutrition, measures = [] } = food;
	if (!nutrition) return null;

	const portions = measures.flatMap(({ id, name }) => {
		const grams = toGrams({ value: 1, measureId: id }, food);
		if (grams === undefined) return [];
		const label = m.nutrition_of_measure({
			measure: localize(name)?.value ?? "",
			grams: formatNumber(grams, { maximumFractionDigits: 1 }),
		});
		return [{ value: id, label, grams }];
	});
	if (portions.length === 0) {
		return (
			<Section title={m.food_nutrition()}>
				<NutritionList nutrition={nutrition} />
			</Section>
		);
	}

	const items = [
		{ value: PER_100_G, label: m.nutrition_of_100_g(), grams: 100 },
		...portions,
	];
	// The measure can be gone since it was picked.
	const { value, grams } =
		items.find((item) => item.value === picked) ?? items[0];
	return (
		<Section title={m.nutrition()}>
			<Select
				items={items}
				value={value}
				onValueChange={(next) => next && setPicked(next)}
			>
				<SelectTrigger size="sm" aria-label={m.nutrition_portion()}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{items.map((item) => (
						<SelectItem key={item.value} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<NutritionList
				nutrition={mapValues(
					nutrition,
					(amount) => amount && (amount * grams) / 100,
				)}
			/>
		</Section>
	);
}
