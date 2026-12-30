import { z } from "zod";
import { amountSchema, measureIdSchema } from "./common/amount";
import { atLeastOne, filledInput } from "./common/filled";
import { everyLanguage, localized, localizedInput } from "./common/localized";
import { numberInput } from "./common/number";
import { validationKey } from "./common/validation";

/** In the order of a shop, which is the default order everywhere. */
export const foodCategorySchema = z.enum(
	[
		"produce",
		"herbs_and_spices",
		"meat",
		"deli",
		"fish_and_seafood",
		"dairy",
		"cheese",
		"bakery",
		"noodles",
		"dry_goods",
		"cereal",
		"baking",
		"canned",
		"condiments_and_sauces",
		"oil_and_vinegar",
		"spreads",
		"sweets",
		"frozen",
		"juices_and_soft_drinks",
		"coffee_and_tea",
		"alcohol",
		"other",
	],
	validationKey("required"),
);
export type FoodCategory = z.infer<typeof foodCategorySchema>;

const foodText = z
	.string()
	.trim()
	.min(1, validationKey("required"))
	.max(100, validationKey("food_name_length"));

const grams = z
	.number()
	.min(0, validationKey("number_invalid"))
	.max(100, validationKey("nutrition_too_high"))
	.optional();

/** Per 100 g. A value that nobody knows is missing, not 0. */
export const nutritionSchema = atLeastOne(
	z.strictObject({
		// Pure fat has about 900.
		kcal: z
			.number()
			.min(0, validationKey("number_invalid"))
			.max(1000, validationKey("nutrition_too_high"))
			.optional(),
		protein: grams,
		fat: grams,
		carbs: grams,
	}),
);
export type Nutrition = z.infer<typeof nutritionSchema>;

/** What one clove, one bunch or one piece of a food is. */
export const measureSchema = z.object({
	/** Stays when the measure is renamed, because amounts point to it. */
	id: measureIdSchema,
	name: localized(foodText),
	/** In grams, or through another measure of the same food. */
	amount: amountSchema,
});
export type Measure = z.infer<typeof measureSchema>;

/** What a food is made of, both in the shared food data and in a workspace. */
export const foodFieldsSchema = z.object({
	name: localized(foodText),
	pluralName: localized(foodText).optional(),
	/** Other names that people search for. */
	aliases: localized(z.array(foodText)).optional(),
	category: foodCategorySchema,
	nutrition: nutritionSchema.optional(),
	gramsPerMl: z.number().positive().optional(),
	measures: z.array(measureSchema).optional(),
});
export type FoodFields = z.infer<typeof foodFieldsSchema>;

/** For the index that sorts by name in the reader's language. See `foodSortName`. */
export const foodSortNameSchema = everyLanguage(z.string());

const typedNumber = numberInput.optional();

/** What `FoodFields` edits, for the schema of a form. */
export const foodFormSchema = z.object({
	name: localizedInput(z.string(), foodFieldsSchema.shape.name),
	pluralName: localizedInput(z.string(), foodFieldsSchema.shape.pluralName),
	aliases: localizedInput(z.array(z.string()), foodFieldsSchema.shape.aliases),
	// Nothing is picked in a new form.
	category: foodCategorySchema.nullable().pipe(foodCategorySchema),
	nutrition: filledInput(
		z.object({
			kcal: typedNumber,
			protein: typedNumber,
			fat: typedNumber,
			carbs: typedNumber,
		}),
		foodFieldsSchema.shape.nutrition,
	),
});
