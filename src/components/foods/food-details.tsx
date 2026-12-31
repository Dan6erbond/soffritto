import { MappedBadge } from "#/components/choices/mapped-badge";
import { FoodNutrition } from "#/components/foods/food-nutrition";
import { FoodWeights } from "#/components/foods/food-weights";
import { Section } from "#/components/section";
import { ValueList } from "#/components/value-list";
import { useFormatDate } from "#/hooks/use-format-date";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { foodSourceIcons, foodSourceLabels } from "#/lib/food-sources";
import { languageName } from "#/lib/language-name";
import { type Localized, languageSchema } from "#/lib/schemas/common/localized";
import type { FoodDetails as Food } from "#/lib/schemas/food-data";
import { m } from "#/paraglide/messages";

/** Every value of a food, with its names in all languages. */
export function FoodDetails({ food }: { food: Food }) {
	const formatDate = useFormatDate();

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
			<FoodNutrition food={food} region="metric" />
			<FoodWeights food={food} />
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
	return (
		<ValueList
			values={languageSchema.options
				.filter((language) => values[language])
				.map((language) => ({
					label: languageName(language),
					value: (
						<span lang={language}>{[values[language]].flat().join(", ")}</span>
					),
				}))}
		/>
	);
}
