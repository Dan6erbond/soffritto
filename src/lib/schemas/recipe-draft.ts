import { z } from "zod";
import { modelChoiceSchema } from "./ai-provider";
import { listedRunSchema } from "./chat";
import { measureRegionSchema } from "./common/amount";
import { idField } from "./common/id";
import { languageSchema } from "./common/localized";
import {
	MAX_ATTACHMENTS,
	photoTypeSchema,
	shownFileSchema,
	uploadedFileSchema,
} from "./file";
import { matchedIngredientSchema } from "./ingredient";
import { recipeFieldsSchema, recipeStepSchema, shortText } from "./recipe";
import { tagNamesSchema } from "./tag";

const { servings, source } = recipeFieldsSchema.shape;

/** The address of a page, always written the same way. */
export const recipeUrlSchema = source.unwrap().shape.url.unwrap();

/** For the schema of a form only. People leave out what every address starts with. */
export const recipeUrlInput = z
	.string()
	.trim()
	.overwrite((text) => (/^(?:\w+:|$)/.test(text) ? text : `https://${text}`))
	.pipe(recipeUrlSchema);

const draftText = z.string().trim().min(1).max(10_000);

/**
 * A recipe as another source tells it, whatever that is: a web page, or a text or photo
 * that an AI reads. Everything is plain text, as people write it. The form turns it into
 * ingredients and steps, and nothing is stored before someone saves that.
 */
export const recipeDraftSchema = z.object({
	/** Missing if it's written in a language that content can't have. */
	language: languageSchema.optional(),
	/** Whose cups it means. Missing if it surely has none. */
	measureRegion: measureRegionSchema.optional(),
	title: shortText,
	description: draftText.optional(),
	servings: servings.optional(),
	lines: z
		.array(
			z.object({
				text: shortText.describe("Such as '2 onions, sliced'."),
				group: shortText.optional().describe("Such as 'For the sauce'."),
				ingredientId: idField("ingredients")
					.optional()
					.describe(
						"The _id of an existing ingredient from find_ingredients, if one matches.",
					),
				unclear: z
					.boolean()
					.optional()
					.describe(
						"True if the amount or unit could not be read reliably; leave the amount/unit out of text instead of guessing.",
					),
			}),
		)
		.max(200),
	steps: z
		.array(
			z.object({
				title: shortText.optional(),
				text: draftText,
				uses: z
					.array(
						z.object({
							line: z
								.int()
								.min(0)
								.describe("The place of the ingredient in `lines`, from 0."),
							share: z
								.number()
								.gt(0)
								.lt(1)
								.optional()
								.describe("0.5 for half. Missing for what other steps leave."),
						}),
					)
					.max(200)
					.optional()
					.describe("Only what the source itself assigns, never a guess."),
			}),
		)
		.max(100),
	tags: tagNamesSchema
		.optional()
		.describe("What kind of dish the source says it is, such as 'Vegetarian'."),
	/** For the whole recipe, also if a step says some of it. */
	minutes: z.object({
		prep: recipeStepSchema.shape.minutes,
		cook: recipeStepSchema.shape.minutes,
		total: recipeStepSchema.shape.minutes,
	}),
	source,
	/** A copy in our storage, which is deleted if nobody saves it. */
	photo: z
		.object({ storageId: idField("_storage"), url: z.string() })
		.optional(),
});
export type RecipeDraft = z.infer<typeof recipeDraftSchema>;

/** The schema handed to the AI when reading a recipe: no internal photo storage id. */
export const aiRecipeDraftSchema = recipeDraftSchema.omit({ photo: true });
export type AiRecipeDraft = z.infer<typeof aiRecipeDraftSchema>;

/** A photo on its way from another site to our storage. */
export const pagePhotoSchema = z.object({
	type: photoTypeSchema,
	bytes: z.instanceof(ArrayBuffer),
});

/** What the server that reads web pages hands over to the one that stores the photo. */
export const recipePageSchema = z.object({
	draft: recipeDraftSchema,
	photo: pagePhotoSchema.optional(),
});
export type RecipePage = z.infer<typeof recipePageSchema>;

export const pageTextSchema = z.object({
	url: recipeUrlSchema,
	text: z.string().max(20_000),
});
export type PageText = z.infer<typeof pageTextSchema>;

export const MAX_IMPORT_TEXT = 20_000;

export const startRecipeImportSchema = z
	.object({
		text: z.string().trim().max(MAX_IMPORT_TEXT).optional(),
		files: uploadedFileSchema.array().max(MAX_ATTACHMENTS).optional(),
		sourceUrl: recipeUrlSchema.optional(),
		model: modelChoiceSchema.optional(),
	})
	.refine(
		({ text, files }) => Boolean(text) || Boolean(files && files.length > 0),
		"required",
	);

export const retryRecipeImportSchema = z.object({
	importId: idField("chats"),
	model: modelChoiceSchema.optional(),
});

/** What the recipe form sees of an AI import while it runs and once it's done. */
export const shownRecipeImportSchema = z.object({
	_id: idField("chats"),
	title: z.string(),
	model: modelChoiceSchema,
	recipeId: idField("recipes").optional(),
	sourceUrl: recipeUrlSchema.optional(),
	files: shownFileSchema.array(),
	lastRun: listedRunSchema.optional(),
	/** The validated recipe draft once the run has finished. */
	draft: recipeDraftSchema.optional(),
	/** Raw assistant text from a stopped or failed run, for partial recovery. */
	partialText: z.string().optional(),
	/** Workspace ingredients that the AI picked by id, already verified to belong here. */
	ingredients: matchedIngredientSchema.array(),
});
export type ShownRecipeImport = z.infer<typeof shownRecipeImportSchema>;
