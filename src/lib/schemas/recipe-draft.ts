import { z } from "zod";
import { measureRegionSchema } from "./common/amount";
import { idField } from "./common/id";
import { languageSchema } from "./common/localized";
import { photoTypeSchema } from "./file";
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
