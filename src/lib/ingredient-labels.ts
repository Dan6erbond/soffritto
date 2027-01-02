import { m } from "#/paraglide/messages";
import type { EnteredIngredient } from "./schemas/ingredient";

export const ingredientFieldLabels: Record<
	Exclude<keyof EnteredIngredient, "photo"> | "photoId",
	() => string
> = {
	name: m.field_name,
	pluralName: m.food_plural_name,
	aliases: m.food_aliases,
	category: m.food_category,
	nutrition: m.nutrition,
	gramsPerMl: m.food_weights,
	measures: m.food_measures,
	scaling: m.scaling_label,
	isWholeOnly: m.ingredient_whole_only,
	partOf: m.ingredient_origin,
	notes: m.ingredient_notes,
	photoId: m.photo,
};
