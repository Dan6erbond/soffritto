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
import { localized, perLanguage } from "./common/localized";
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
	id: z
		.string()
		.min(1)
		.describe("Stable line id; keep existing ids when editing"),
	item: itemSchema.describe("Existing ingredient or recipe"),
	/** Missing for "salt to taste". */
	amount: amountSchema.optional().describe("Total amount for the recipe"),
	note: localized(shortText)
		.optional()
		.describe(`Preparation note, such as 'sliced'. ${perLanguage}`),
	isOptional: z.boolean().describe("Whether this ingredient is optional"),
	/** Only if it differs from what the ingredient says. */
	scaling: scalingSchema
		.optional()
		.describe("How the amount scales with servings"),
});
export type RecipeLine = z.infer<typeof recipeLineSchema>;

/** What a step takes from a line of the recipe. */
export const stepUseSchema = z.object({
	/** Stays when the use is edited, because the text of the step can mention it. */
	id: z
		.string()
		.min(1)
		.describe("Stable use id; keep existing ids when editing"),
	lineId: z.string().min(1).describe("The id of a line in `lines`"),
	/** Missing for whatever the other steps leave. */
	amount: amountSchema
		.optional()
		.describe("Amount used in this step; omit for the remainder"),
	note: localized(shortText)
		.optional()
		.describe(`Step-specific note. ${perLanguage}`),
});
export type StepUse = z.infer<typeof stepUseSchema>;

export const recipeStepSchema = z.object({
	/** Stays when the step is edited or moved. */
	id: z
		.string()
		.min(1)
		.describe("Stable step id; keep existing ids when editing"),
	title: localized(shortText)
		.optional()
		.describe(`Optional short step title. ${perLanguage}`),
	text: localized(richTextSchema).describe(`Step instructions. ${perLanguage}`),
	kind: stepKindSchema
		.optional()
		.describe("Kind of step: prep, cook, bake, marinate, or rest"),
	minutes: minutesSchema
		.optional()
		.describe("Duration of this step in minutes"),
	/** Nobody has to stay with it, as with a stew that simmers. */
	isHandsOff: z
		.boolean()
		.optional()
		.describe("True when nobody has to attend the step, such as simmering"),
	uses: z
		.array(stepUseSchema)
		.max(100)
		.optional()
		.describe("Ingredients from `lines` used in this step"),
});
export type RecipeStep = z.infer<typeof recipeStepSchema>;

export const recipeFieldsSchema = z.object({
	title: localized(shortText).describe(`Recipe title. ${perLanguage}`),
	description: localized(richTextSchema)
		.optional()
		.describe(`Short recipe description. ${perLanguage}`),
	servings: z
		.number(validationKey("number_invalid"))
		.positive(validationKey("number_invalid"))
		.max(1000, validationKey("number_invalid"))
		.describe("Number of portions"),
	/** How much it makes, such as 300 ml of sauce. */
	yield: commonAmountSchema.optional().describe("Total yield, such as 300 ml"),
	lines: z
		.array(recipeLineSchema)
		.max(200)
		.describe("Total ingredient lines of the recipe"),
	steps: z.array(recipeStepSchema).max(100).describe("Ordered cooking steps"),
	/** Time that belongs to no step. */
	extraMinutes: atLeastOne(
		z.strictObject({
			prep: minutesSchema.optional().describe("Extra prep minutes"),
			cook: minutesSchema.optional().describe("Extra cook minutes"),
			bake: minutesSchema.optional().describe("Extra bake minutes"),
			marinate: minutesSchema.optional().describe("Extra marinate minutes"),
			rest: minutesSchema.optional().describe("Extra rest minutes"),
		}),
	)
		.optional()
		.describe("Time not covered by individual steps, in minutes"),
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
				.optional()
				.describe("Source web URL"),
			author: shortText.optional().describe("Source author or site name"),
		}),
	)
		.optional()
		.describe("Where the recipe comes from"),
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
	item: z
		.union([
			itemSchema,
			z.strictObject({
				newIngredient: newIngredientSchema.describe(
					"New ingredient to create in the same transaction",
				),
			}),
		])
		.describe(
			"Existing ingredientId, recipeId, or newIngredient (check find_ingredients first)",
		),
	amount: z
		.union([
			amountSchema,
			z.strictObject({
				value: amountValueSchema,
				/** A measure that the ingredient gets, unless it has one with this name. */
				newMeasure: measureSchema
					.omit({ id: true })
					.describe("New food-specific measure to add to the ingredient"),
			}),
		])
		.optional()
		.describe("Total amount for the recipe"),
});
export type WrittenLine = z.infer<typeof writtenLineSchema>;

/** What people enter about a recipe. */
export const createRecipeSchema = recipeFieldsSchema.extend({
	lines: z
		.array(writtenLineSchema)
		.max(200)
		.describe("Total ingredient lines; keep existing ids when editing"),
	tags: tagNamesSchema.describe(
		"Tag names; reuse existing tags from list_tags before adding new ones",
	),
	photo: uploadedPhotoSchema.optional(),
	sourceFiles: attachedFilesSchema.optional(),
	/** The AI import chat this recipe was created from, if any. */
	importId: idField("chats").optional(),
});
export const updateRecipeSchema = updateSchemaOf(
	createRecipeSchema.omit({ importId: true }),
);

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
