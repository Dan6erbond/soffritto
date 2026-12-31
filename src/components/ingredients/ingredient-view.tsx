import type { ReactNode } from "react";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { NutritionList } from "#/components/foods/nutrition-list";
import { RichText } from "#/components/rich-text/rich-text";
import { useLocalized } from "#/hooks/use-localized";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import type { ShownIngredient } from "#/lib/schemas/ingredient";
import { m } from "#/paraglide/messages";
import { ArchivedBadge } from "./archived-badge";

/**
 * Everything about an ingredient except its name, which the drawer or page around it has
 * as its title. Leaves out what is empty, and loads nothing itself.
 */
export function IngredientView({
	ingredient,
}: {
	ingredient: ShownIngredient;
}) {
	const localize = useLocalized();
	const { category, nutrition, archivedAt } = ingredient;
	const plural = localize(ingredient.pluralName);
	const aliases = localize(ingredient.aliases);
	const notes = localize(ingredient.notes);

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-wrap gap-2">
				<MappedBadge
					labels={foodCategoryLabels}
					icons={foodCategoryIcons}
					value={category}
				/>
				{archivedAt && <ArchivedBadge />}
			</div>
			{plural && (
				<Section title={m.food_plural_name()}>
					<p lang={plural.language}>{plural.value}</p>
				</Section>
			)}
			{aliases && (
				<Section title={m.food_aliases()}>
					<p lang={aliases.language}>{aliases.value.join(", ")}</p>
				</Section>
			)}
			{nutrition && (
				<Section title={m.food_nutrition()}>
					<NutritionList nutrition={nutrition} />
				</Section>
			)}
			{notes && (
				<Section title={m.ingredient_notes()}>
					<RichText text={notes.value} lang={notes.language} />
				</Section>
			)}
		</div>
	);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-1.5">
			<h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
			{children}
		</section>
	);
}
