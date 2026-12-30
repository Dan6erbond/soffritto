import { z } from "zod";
import { auditSchema } from "./common/audit";
import { idField } from "./common/id";
import { searchableSchema } from "./common/searchable";
import { foodFieldsSchema, foodSortNameSchema } from "./food";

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
	.extend({
		source: foodSourceSchema,
		/** Filled by a trigger, like `searchText`. */
		sortName: foodSortNameSchema.optional(),
	});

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
export const foodDetailsSchema = listedFoodSchema.extend(
	foodFieldsSchema.shape,
);
export type FoodDetails = z.infer<typeof foodDetailsSchema>;

export const foodImportSchema = auditSchema.extend({
	source: foodSourceSchema,
	/** Foods saved so far, and how many of them were new or had changed. */
	total: z.number(),
	added: z.number(),
	updated: z.number(),
	finishedAt: z.number().optional(),
	failedAt: z.number().optional(),
});

export const listedFoodImportSchema = foodImportSchema.pick({
	total: true,
	added: true,
	updated: true,
	finishedAt: true,
	failedAt: true,
});
export type ListedFoodImport = z.infer<typeof listedFoodImportSchema>;

/** Where the import of a source stands. Null if there was none. */
export const foodSourceStatusSchema = z.object({
	source: foodSourceSchema,
	latest: listedFoodImportSchema.nullable(),
	/** Tells how many foods there are, also while the next import runs. */
	latestFinished: listedFoodImportSchema.nullable(),
});
export type FoodSourceStatus = z.infer<typeof foodSourceStatusSchema>;
