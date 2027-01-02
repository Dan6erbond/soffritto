import { z } from "zod";
import { isCircular, measureIdOf, PIECE } from "#/lib/units";
import { amountInput, amountSchema, measureIdSchema } from "./common/amount";
import { atLeastOne, filledInput } from "./common/filled";
import { localized, localizedInput, perLanguage } from "./common/localized";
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

export const foodText = z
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
			.optional()
			.describe("Energy in kcal"),
		protein: grams.describe("In grams"),
		fat: grams.describe("In grams"),
		carbs: grams.describe("In grams"),
	}),
);
export type Nutrition = z.infer<typeof nutritionSchema>;

/** What one clove, one bunch or one piece of a food is. */
export const measureSchema = z.object({
	/** Stays when the measure is renamed, because amounts point to it. */
	id: measureIdSchema.describe(
		"A short name of your own for a new one, such as clove. An existing one keeps its id.",
	),
	name: localized(foodText).describe(`Such as "clove". ${perLanguage}`),
	/**
	 * In grams, or through another measure of the same food. Missing if nobody has weighed
	 * it, as when someone adds a clove while writing a recipe.
	 */
	amount: amountSchema
		.optional()
		.describe("How much one of it is, such as 5 g. Leave it out if unknown."),
});
export type Measure = z.infer<typeof measureSchema>;

const measuresSchema = z.array(measureSchema).superRefine((measures, ctx) => {
	for (const [index, measure] of measures.entries()) {
		const usedId = measure.amount && measureIdOf(measure.amount);
		const isUnknown =
			usedId !== undefined &&
			usedId !== PIECE &&
			!measures.some(({ id }) => id === usedId);
		const message = isUnknown
			? validationKey("measure_unknown")
			: isCircular(measure, measures) && validationKey("measure_circular");
		// The part of the amount that the person has to change.
		const path = [index, "amount", "unit"];
		if (message) ctx.addIssue({ code: "custom", message, path });
	}
	if (new Set(measures.map(({ id }) => id)).size < measures.length) {
		ctx.addIssue({
			code: "custom",
			message: validationKey("measure_circular"),
		});
	}
});

/** What a food is made of, both in the shared food data and in a workspace. */
export const foodFieldsSchema = z.object({
	name: localized(foodText).describe(`Such as "Lemon". ${perLanguage}`),
	pluralName: localized(foodText)
		.optional()
		.describe(`Such as "Lemons". ${perLanguage}`),
	/** Other names that people search for. */
	aliases: localized(z.array(foodText))
		.optional()
		.describe(`Other names that people search for. ${perLanguage}`),
	category: foodCategorySchema.describe("Where a shop has it"),
	nutrition: nutritionSchema
		.optional()
		.describe("Per 100 g. Leave out what you don't know for sure."),
	gramsPerMl: z
		.number()
		.positive(validationKey("number_invalid"))
		.optional()
		.describe("How many grams 1 ml weighs"),
	measures: measuresSchema
		.optional()
		.describe(
			"What one clove, bunch or piece of it is. The list replaces the old one, so send all of them.",
		),
});
export type FoodFields = z.infer<typeof foodFieldsSchema>;

const typedNumber = numberInput.optional();

/** People weigh 100 ml, and we store grams per ml. */
const weightOf100Ml = z.codec(
	numberInput.optional(),
	foodFieldsSchema.shape.gramsPerMl,
	{
		decode: (grams) => (grams === undefined ? undefined : grams / 100),
		encode: (gramsPerMl) =>
			gramsPerMl && Number((gramsPerMl * 100).toPrecision(6)),
	},
);

const measureFormSchema = z.object({
	id: measureIdSchema,
	name: localizedInput(z.string(), measureSchema.shape.name),
	amount: amountInput,
});
export type MeasureInput = z.input<typeof measureFormSchema>;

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
	gramsPerMl: weightOf100Ml,
	measures: z.codec(
		z.array(measureFormSchema).optional(),
		foodFieldsSchema.shape.measures,
		{
			decode: (measures) => (measures?.length ? measures : undefined),
			encode: (measures) =>
				measures as z.output<typeof measureFormSchema>[] | undefined,
		},
	),
});
