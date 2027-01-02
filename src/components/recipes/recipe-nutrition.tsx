import { groupBy } from "es-toolkit";
import { EntityBadge } from "#/components/entities/entity-badge";
import { NutritionList } from "#/components/foods/nutrition-list";
import { Section } from "#/components/section";
import type { NutritionGapReason, ShownRecipe } from "#/lib/schemas/recipe";
import { typedKeys } from "#/lib/typed-keys";
import { m } from "#/paraglide/messages";

const reasonLabels: Record<NutritionGapReason, () => string> = {
	nutrition: m.nutrition_gap_nutrition,
	weight: m.nutrition_gap_weight,
	amount: m.nutrition_gap_amount,
	recipe: m.nutrition_gap_recipe,
};

/** What one portion has, and which ingredients are missing in that. */
export function RecipeNutrition({
	nutrition: { perPortion, gaps },
}: Pick<ShownRecipe, "nutrition">) {
	const hasTotal = Object.keys(perPortion).length > 0;
	if (!hasTotal && gaps.length === 0) return null;
	const byReason = groupBy(gaps, ({ reason }) => reason);

	return (
		<Section title={m.recipe_nutrition()}>
			{hasTotal && <NutritionList nutrition={perPortion} />}
			{gaps.length > 0 && (
				<div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
					<p>{m.recipe_nutrition_incomplete()}</p>
					<ul className="flex flex-col gap-1.5">
						{typedKeys(byReason).map((reason) => (
							<li key={reason} className="flex flex-wrap items-center gap-1.5">
								{reasonLabels[reason]()}
								{byReason[reason].map(({ kind, id }) => (
									<EntityBadge key={id} kind={kind} id={id} />
								))}
							</li>
						))}
					</ul>
				</div>
			)}
		</Section>
	);
}
