import { mapValues } from "es-toolkit";
import { useState } from "react";
import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { Section } from "#/components/section";
import { useLocalized } from "#/hooks/use-localized";
import { formatNumber } from "#/lib/format-number";
import type { MeasureRegion } from "#/lib/schemas/common/amount";
import type { FoodFields } from "#/lib/schemas/food";
import { toGrams } from "#/lib/units";
import { m } from "#/paraglide/messages";
import { NutritionList } from "./nutrition-list";

const PER_100_G = "100g";

/** The nutrition of 100 g, or of one of the measures whose weight is known. */
export function FoodNutrition({
	food,
	region,
}: {
	food: Pick<FoodFields, "nutrition" | "gramsPerMl" | "measures">;
	/** Whose spoons and cups the measures are counted in. */
	region: MeasureRegion;
}) {
	const localize = useLocalized();
	const [picked, setPicked] = useState(PER_100_G);
	const { nutrition, measures = [] } = food;
	if (!nutrition) return null;

	const portions = measures.flatMap(({ id, name }) => {
		const grams = toGrams({ value: 1, measureId: id }, food, region);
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
			<ChoiceToggle
				label={m.nutrition_portion()}
				choices={items.map((item) => item.value)}
				value={value}
				onValueChange={setPicked}
			>
				{(choice) => items.find((item) => item.value === choice)?.label}
			</ChoiceToggle>
			<NutritionList
				nutrition={mapValues(
					nutrition,
					(amount) => amount && (amount * grams) / 100,
				)}
			/>
		</Section>
	);
}
