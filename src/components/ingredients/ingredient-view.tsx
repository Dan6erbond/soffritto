import { AuthorSections } from "#/components/authors";
import { MappedBadge } from "#/components/choices/mapped-badge";
import { EntityBadge } from "#/components/entities/entity-badge";
import { ExternalLink } from "#/components/external-link";
import { FoodNutrition } from "#/components/foods/food-nutrition";
import { FoodWeights } from "#/components/foods/food-weights";
import { SourceLicences } from "#/components/foods/source-licences";
import { Photo } from "#/components/photo";
import { RichText } from "#/components/rich-text/rich-text";
import { Section } from "#/components/section";
import { Badge } from "#/components/ui/badge";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { foodSources } from "#/lib/food-sources";
import { formatNumber } from "#/lib/format-number";
import { scalingOf } from "#/lib/recipes/scale";
import { scalingIcons, scalingLabels } from "#/lib/scalings";
import type { ShownIngredient } from "#/lib/schemas/ingredient";
import { typedKeys } from "#/lib/typed-keys";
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
	const { measureRegion } = useWorkspace();
	const { category, partOf, archivedAt, foodIds } = ingredient;
	const scaling = scalingOf(ingredient);
	const plural = localize(ingredient.pluralName);
	const aliases = localize(ingredient.aliases);
	const notes = localize(ingredient.notes);

	return (
		<div className="flex flex-col gap-5">
			<Photo url={ingredient.photoUrl} className="aspect-video w-full" />
			<div className="flex flex-wrap gap-2">
				<MappedBadge
					labels={foodCategoryLabels}
					icons={foodCategoryIcons}
					value={category}
				/>
				{scaling !== "normal" && (
					<MappedBadge
						variant="outline"
						labels={scalingLabels}
						icons={scalingIcons}
						value={scaling}
					/>
				)}
				{ingredient.isWholeOnly && (
					<Badge variant="outline">{m.ingredient_whole_only()}</Badge>
				)}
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
			{partOf && (
				<Section title={m.ingredient_part_of()}>
					<div className="flex flex-wrap items-center gap-2 text-sm">
						<EntityBadge kind="ingredient" id={partOf.ingredientId} />
						{partOf.gramsPerWhole !== undefined &&
							m.ingredient_from_one_whole({
								grams: formatNumber(partOf.gramsPerWhole),
							})}
					</div>
				</Section>
			)}
			<FoodNutrition food={ingredient} region={measureRegion} />
			<FoodWeights food={ingredient} />
			{foodIds && (
				<Section title={m.food_source()}>
					{typedKeys(foodIds).map((source) => (
						<div key={source}>
							<ExternalLink href={foodSources[source].link}>
								{foodSources[source].name}
							</ExternalLink>
							<SourceLicences source={source} />
						</div>
					))}
				</Section>
			)}
			{notes && (
				<Section title={m.ingredient_notes()}>
					<RichText text={notes.value} lang={notes.language} />
				</Section>
			)}
			<AuthorSections record={ingredient} />
		</div>
	);
}
