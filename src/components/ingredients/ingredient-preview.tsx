import { MappedBadge } from "#/components/choices/mapped-badge";
import { NutritionList } from "#/components/foods/nutrition-list";
import { Photo } from "#/components/photo";
import { Section } from "#/components/section";
import { useIngredientPreview } from "#/hooks/use-ingredient";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { m } from "#/paraglide/messages";
import { ArchivedBadge } from "./archived-badge";

/** The preview of an ingredient's badge. */
export function IngredientPreview({ id }: { id: string }) {
	const ingredient = useIngredientPreview(id);
	if (!ingredient) return null;
	const { category, nutrition, archivedAt } = ingredient;

	return (
		<>
			<Photo url={ingredient.photoUrl} className="aspect-video w-full" />
			<div className="flex flex-wrap gap-2">
				<MappedBadge
					labels={foodCategoryLabels}
					icons={foodCategoryIcons}
					value={category}
				/>
				{archivedAt && <ArchivedBadge />}
			</div>
			{nutrition && (
				<Section title={m.food_nutrition()}>
					<NutritionList nutrition={nutrition} />
				</Section>
			)}
		</>
	);
}
