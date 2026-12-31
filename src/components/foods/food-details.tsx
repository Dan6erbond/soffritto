import { MappedBadge } from "#/components/choices/mapped-badge";
import { NutritionList } from "#/components/foods/nutrition-list";
import { Section } from "#/components/section";
import { ValueList } from "#/components/value-list";
import { useFormatDate } from "#/hooks/use-format-date";
import { useLocalized } from "#/hooks/use-localized";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { foodSourceIcons, foodSourceLabels } from "#/lib/food-sources";
import { formatNumber } from "#/lib/format-number";
import type { Amount } from "#/lib/schemas/common/amount";
import { type Localized, languageSchema } from "#/lib/schemas/common/localized";
import type { Measure } from "#/lib/schemas/food";
import type { FoodDetails as Food } from "#/lib/schemas/food-data";
import { unitLabels } from "#/lib/unit-labels";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";

/** Every value of a food, with its names in all languages. */
export function FoodDetails({ food }: { food: Food }) {
	const formatDate = useFormatDate();
	const { nutrition, gramsPerMl, measures = [] } = food;

	return (
		<div className="flex flex-col gap-5">
			<Section title={m.field_name()}>
				<EveryLanguage values={food.name} />
			</Section>
			{food.pluralName && (
				<Section title={m.food_plural_name()}>
					<EveryLanguage values={food.pluralName} />
				</Section>
			)}
			{food.aliases && (
				<Section title={m.food_aliases()}>
					<EveryLanguage values={food.aliases} />
				</Section>
			)}
			<Section title={m.food_category()}>
				<MappedBadge
					labels={foodCategoryLabels}
					icons={foodCategoryIcons}
					value={food.category}
				/>
			</Section>
			{nutrition && (
				<Section title={m.food_nutrition()}>
					<NutritionList nutrition={nutrition} />
				</Section>
			)}
			{(gramsPerMl || measures.length > 0) && (
				<Section title={m.food_weights()}>
					{gramsPerMl && (
						<p>
							{m.food_weight_of_100_ml({
								grams: formatNumber(Math.round(gramsPerMl * 1000) / 10),
							})}
						</p>
					)}
					{measures.map((measure) => (
						<MeasureText
							key={measure.id}
							measure={measure}
							measures={measures}
						/>
					))}
				</Section>
			)}
			<Section title={m.food_source()}>
				<MappedBadge
					variant="outline"
					labels={foodSourceLabels}
					icons={foodSourceIcons}
					value={food.source}
				/>
			</Section>
			<Section title={m.food_updated()}>
				<p>{formatDate(food.updatedAt)}</p>
			</Section>
		</div>
	);
}

function EveryLanguage({ values }: { values: Localized<string | string[]> }) {
	const names = new Intl.DisplayNames([getLocale()], { type: "language" });
	return (
		<ValueList
			values={languageSchema.options
				.filter((language) => values[language])
				.map((language) => ({
					label: names.of(language) ?? language,
					value: (
						<span lang={language}>{[values[language]].flat().join(", ")}</span>
					),
				}))}
		/>
	);
}

function MeasureText({
	measure,
	measures,
}: {
	measure: Measure;
	measures: Measure[];
}) {
	const localize = useLocalized();
	const unitOf = (amount: Amount) => {
		if ("unit" in amount)
			return unitLabels[amount.unit]({ count: amount.value });
		const other = measures.find(({ id }) => id === amount.measureId);
		return localize(other?.name)?.value ?? "";
	};
	return (
		<p>
			{m.food_measure({
				measure: localize(measure.name)?.value ?? "",
				amount: `${formatNumber(measure.amount.value)} ${unitOf(measure.amount)}`,
			})}
		</p>
	);
}
