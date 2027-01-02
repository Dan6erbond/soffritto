import { z } from "zod";
import { sourceUrl } from "#/lib/recipes/source-url";
import {
	amountSchema,
	amountValueSchema,
	commonAmountSchema,
} from "./common/amount";
import { archivableSchema } from "./common/archivable";
import { authorsSchema } from "./common/authors";
import { atLeastOne } from "./common/filled";
import { idField } from "./common/id";
import { itemSchema } from "./common/item";
import { localized } from "./common/localized";
import { namedSchema } from "./common/named";
import { scalingSchema } from "./common/scaling";
import { searchableSchema } from "./common/searchable";
import { updateSchemaOf } from "./common/update";
import { validationKey } from "./common/validation";
import { entityKindSchema } from "./entity";
import {
	attachedFilesSchema,
	shownFileSchema,
	uploadedPhotoSchema,
} from "./file";
import { foodFieldsSchema, measureSchema } from "./food";
import { previewedIngredientSchema } from "./ingredient";
import { richTextSchema } from "./rich-text";
import { listedTagSchema, tagNamesSchema } from "./tag";

export const shortText = z
	.string()
	.trim()
	.min(1, validationKey("required"))
	.max(200, validationKey("text_too_long"));

/** What someone does in a step, or what a recipe's time is spent on. */
export const stepKindSchema = z.enum([
	"prep",
	"cook",
	"bake",
	"marinate",
	"rest",
]);
export type StepKind = z.infer<typeof stepKindSchema>;

export const minutesSchema = z
	.number(validationKey("minutes_invalid"))
	.int(validationKey("minutes_invalid"))
	.positive(validationKey("minutes_invalid"))
	// A dough can rest for days, but nothing takes longer than two months.
	.max(60 * 24 * 60, validationKey("minutes_invalid"));

export const recipeLineSchema = z.object({
	/** Stays when the line is edited or moved, because steps point to it. */
	id: z.string().min(1),
	item: itemSchema,
	/** Missing for "salt to taste". */
	amount: amountSchema.optional(),
	note: localized(shortText).optional(),
	isOptional: z.boolean(),
	/** Only if it differs from what the ingredient says. */
	scaling: scalingSchema.optional(),
});
export type RecipeLine = z.infer<typeof recipeLineSchema>;

/** What a step takes from a line of the recipe. */
export const stepUseSchema = z.object({
	/** Stays when the use is edited, because the text of the step can mention it. */
	id: z.string().min(1),
	lineId: z.string().min(1),
	/** Missing for whatever the other steps leave. */
	amount: amountSchema.optional(),
	note: localized(shortText).optional(),
});
export type StepUse = z.infer<typeof stepUseSchema>;

export const recipeStepSchema = z.object({
	/** Stays when the step is edited or moved. */
	id: z.string().min(1),
	title: localized(shortText).optional(),
	text: localized(richTextSchema),
	kind: stepKindSchema.optional(),
	minutes: minutesSchema.optional(),
	/** Nobody has to stay with it, as with a stew that simmers. */
	isHandsOff: z.boolean().optional(),
	uses: z.array(stepUseSchema).max(100).optional(),
});
export type RecipeStep = z.infer<typeof recipeStepSchema>;

export const recipeFieldsSchema = z.object({
	title: localized(shortText),
	description: localized(richTextSchema).optional(),
	servings: z
		.number(validationKey("number_invalid"))
		.positive(validationKey("number_invalid"))
		.max(1000, validationKey("number_invalid")),
	/** How much it makes, such as 300 ml of sauce. */
	yield: commonAmountSchema.optional(),
	lines: z.array(recipeLineSchema).max(200),
	steps: z.array(recipeStepSchema).max(100),
	/** Time that belongs to no step. */
	extraMinutes: atLeastOne(
		z.strictObject({
			prep: minutesSchema.optional(),
			cook: minutesSchema.optional(),
			bake: minutesSchema.optional(),
			marinate: minutesSchema.optional(),
			rest: minutesSchema.optional(),
		}),
	).optional(),
	source: atLeastOne(
		z.strictObject({
			url: z
				.url({
					protocol: /^https?$/,
					message: validationKey("url_invalid"),
				})
				// Browsers disagree about spaces in an address, so none are allowed.
				.regex(/^\S+$/, validationKey("url_invalid"))
				.overwrite((url) => sourceUrl(url) ?? url)
				.optional(),
			author: shortText.optional(),
		}),
	).optional(),
});

/** How much a recipe makes, to know what an amount of it is. */
export type RecipeSize = Pick<
	z.infer<typeof recipeFieldsSchema>,
	"servings" | "yield"
>;

/** An ingredient that is created together with the recipe, unless its name exists by then. */
const newIngredientSchema = foodFieldsSchema.pick({
	name: true,
	category: true,
});

/** A line as people hand it in. What doesn't exist yet comes along with it. */
export const writtenLineSchema = recipeLineSchema.extend({
	item: z.union([
		itemSchema,
		z.strictObject({ newIngredient: newIngredientSchema }),
	]),
	amount: z
		.union([
			amountSchema,
			z.strictObject({
				value: amountValueSchema,
				/** A measure that the ingredient gets, unless it has one with this name. */
				newMeasure: measureSchema.omit({ id: true }),
			}),
		])
		.optional(),
});
export type WrittenLine = z.infer<typeof writtenLineSchema>;

/** What people enter about a recipe. */
export const createRecipeSchema = recipeFieldsSchema.extend({
	lines: z.array(writtenLineSchema).max(200),
	tags: tagNamesSchema,
	photo: uploadedPhotoSchema.optional(),
	sourceFiles: attachedFilesSchema.optional(),
});
export const updateRecipeSchema = updateSchemaOf(createRecipeSchema);

/** All that people can change about a recipe, as it's stored. */
export const recipeContentSchema = recipeFieldsSchema.extend({
	tagIds: z.array(idField("tags")),
	photoId: idField("files").optional(),
	/** Where the recipe is from, such as photos of a page in a cookbook. */
	sourceFileIds: z.array(idField("files")).optional(),
});
export type RecipeContent = z.infer<typeof recipeContentSchema>;

export const recipeSchema = searchableSchema
	.extend(recipeContentSchema.shape)
	.extend(namedSchema.shape)
	.extend(archivableSchema.shape)
	.extend({ workspaceId: idField("workspaces") });

/**
 * What a recipe is made of, once per item. A copy of what is in its lines, because
 * Convex can't index the inside of a list. Only a trigger writes it.
 */
export const recipeUseSchema = z.object({
	workspaceId: idField("workspaces"),
	recipeId: idField("recipes"),
	item: itemSchema,
});

/** What cards, badges and the page of a recipe have in common. */
const recipeSummarySchema = recipeSchema
	.pick({
		title: true,
		servings: true,
		archivedAt: true,
		updatedAt: true,
	})
	.extend({
		_id: idField("recipes"),
		_creationTime: z.number(),
		photoUrl: z.string().optional(),
		tags: z.array(listedTagSchema),
		/** Everything together. Missing if the recipe says nothing about time. */
		totalMinutes: z.number().optional(),
		/** The part of it in which someone has to do something. */
		activeMinutes: z.number().optional(),
		/** Whether something has to rest or marinate so long that people plan ahead. */
		startsAhead: z.boolean(),
	});

/** A recipe in the list, with what the list shows, filters and sorts by. */
export const recipeRowSchema = recipeSummarySchema.extend({
	tagIds: recipeSchema.shape.tagIds,
	ingredientIds: z.array(idField("ingredients")),
});
export type RecipeRow = z.infer<typeof recipeRowSchema>;

/** For pickers and links. `name` is its title, as with every kind of record. */
export const recipeNameSchema = z.object({
	_id: idField("recipes"),
	name: recipeSchema.shape.title,
});

/** For the badge of a recipe and its preview. */
export const previewedRecipeSchema = recipeSummarySchema
	.omit({ title: true })
	.extend(recipeNameSchema.shape)
	.extend(recipeFieldsSchema.pick({ yield: true }).shape);

/** What a line needs to know about a recipe that it takes. */
export const matchedRecipeSchema = previewedRecipeSchema.pick({
	_id: true,
	name: true,
	servings: true,
	yield: true,
});
export type MatchedRecipe = z.infer<typeof matchedRecipeSchema>;

/** Why something in a recipe is missing in its nutrition. */
const nutritionGapReasonSchema = z.enum([
	/** The ingredient doesn't say what is in it. */
	"nutrition",
	/** Nobody knows what the amount weighs. */
	"weight",
	/** As in "salt to taste". */
	"amount",
	/** Nobody knows how much of a recipe the amount is. */
	"recipe",
]);
export type NutritionGapReason = z.infer<typeof nutritionGapReasonSchema>;

const recipeNutritionSchema = z.object({
	/** Only what is known. */
	perPortion: z.object({
		kcal: z.number().optional(),
		protein: z.number().optional(),
		fat: z.number().optional(),
		carbs: z.number().optional(),
	}),
	/** What is missing in it. */
	gaps: z.array(
		z.object({
			kind: entityKindSchema,
			id: z.string(),
			reason: nutritionGapReasonSchema,
		}),
	),
});

/** A recipe on its own page, with the ingredients and recipes that its lines point to. */
export const shownRecipeSchema = recipeSummarySchema
	.extend(recipeContentSchema.shape)
	.extend(authorsSchema.shape)
	.extend({
		ingredients: z.array(previewedIngredientSchema),
		recipes: z.array(matchedRecipeSchema),
		sourceFiles: z.array(shownFileSchema),
		nutrition: recipeNutritionSchema,
	});
export type ShownRecipe = z.infer<typeof shownRecipeSchema>;
