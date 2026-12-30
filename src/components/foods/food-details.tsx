import type { ReactNode } from "react";
import { MappedBadge } from "#/components/choices/mapped-badge";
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
		<dl className="flex flex-col gap-4 text-sm">
			<Detail label={m.field_name()}>
				<EveryLanguage values={food.name} />
			</Detail>
			{food.pluralName && (
				<Detail label={m.food_plural_name()}>
					<EveryLanguage values={food.pluralName} />
				</Detail>
			)}
			{food.aliases && (
				<Detail label={m.food_aliases()}>
					<EveryLanguage values={food.aliases} />
				</Detail>
			)}
			<Detail label={m.food_category()}>
				<MappedBadge
					labels={foodCategoryLabels}
					icons={foodCategoryIcons}
					value={food.category}
				/>
			</Detail>
			<Detail label={m.food_nutrition()}>
				<Pairs
					pairs={[
						[m.nutrition_kcal(), formatNumber(nutrition?.kcal)],
						[m.nutrition_protein(), formatNumber(nutrition?.protein)],
						[m.nutrition_fat(), formatNumber(nutrition?.fat)],
						[m.nutrition_carbs(), formatNumber(nutrition?.carbs)],
					]}
				/>
			</Detail>
			{(gramsPerMl || measures.length > 0) && (
				<Detail label={m.food_weights()}>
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
				</Detail>
			)}
			<Detail label={m.food_source()}>
				<MappedBadge
					variant="outline"
					labels={foodSourceLabels}
					icons={foodSourceIcons}
					value={food.source}
				/>
			</Detail>
			<Detail label={m.food_updated()}>{formatDate(food.updatedAt)}</Detail>
		</dl>
	);
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex flex-col gap-1">
			<dt className="text-muted-foreground">{label}</dt>
			<dd>{children}</dd>
		</div>
	);
}

function Pairs({ pairs }: { pairs: [string, string][] }) {
	return (
		<ul>
			{pairs.map(([label, value]) => (
				<li key={label} className="flex justify-between gap-4 tabular-nums">
					<span>{label}</span>
					<span>{value}</span>
				</li>
			))}
		</ul>
	);
}

function EveryLanguage({ values }: { values: Localized<string | string[]> }) {
	const names = new Intl.DisplayNames([getLocale()], { type: "language" });
	return (
		<ul>
			{languageSchema.options
				.filter((language) => values[language])
				.map((language) => (
					<li key={language} className="flex justify-between gap-4">
						<span lang={language}>{[values[language]].flat().join(", ")}</span>
						<span className="text-muted-foreground">{names.of(language)}</span>
					</li>
				))}
		</ul>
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
