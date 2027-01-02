import { mapValues } from "es-toolkit";
import { z } from "zod";
import { authorsSchema } from "./common/authors";
import { idField } from "./common/id";
import { namedSchema } from "./common/named";
import { searchableSchema } from "./common/searchable";
import { foodFieldsSchema } from "./food";

/** The databases that foods come from. */
export const foodSourceSchema = z.enum(["tandoor"]);
export type FoodSource = z.infer<typeof foodSourceSchema>;

/** A food as a source adapter returns it. */
export const sourceFoodSchema = foodFieldsSchema.extend({
	/** Its id in the source, such as `food-garlic`. */
	sourceId: z.string(),
});
export type SourceFood = z.infer<typeof sourceFoodSchema>;

/** A template for ingredients, shared by all workspaces. Only the import writes it. */
export const foodSchema = searchableSchema
	.extend(sourceFoodSchema.shape)
	.extend(namedSchema.shape)
	.extend({ source: foodSourceSchema });

/** For each source, the food that an ingredient is linked to. */
export const foodIdsSchema = z.object(
	mapValues(foodSourceSchema.enum, () => idField("foods").optional()),
);

/** A food that the form of an ingredient suggests, with what it fills in. */
export const suggestedFoodSchema = foodFieldsSchema.extend({
	_id: idField("foods"),
	source: foodSourceSchema,
});
export type SuggestedFood = z.infer<typeof suggestedFoodSchema>;

/** A food in the table for admins. */
export const listedFoodSchema = foodSchema
	.pick({
		name: true,
		category: true,
		source: true,
		nutrition: true,
		updatedAt: true,
	})
	.extend({ _id: idField("foods") });
export type ListedFood = z.infer<typeof listedFoodSchema>;

/** All that people see of a food. */
export const foodDetailsSchema = listedFoodSchema
	.extend(foodFieldsSchema.shape)
	.extend(authorsSchema.shape);
export type FoodDetails = z.infer<typeof foodDetailsSchema>;
