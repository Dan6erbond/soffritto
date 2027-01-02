import { z } from "zod";
import { archivableSchema } from "./common/archivable";
import { authorsSchema } from "./common/authors";
import { filledInput } from "./common/filled";
import { idField } from "./common/id";
import { languageSchema, localized, localizedInput } from "./common/localized";
import { namedSchema } from "./common/named";
import { numberInput } from "./common/number";
import { scalingFieldsSchema } from "./common/scaling";
import { searchableSchema } from "./common/searchable";
import { updateSchemaOf } from "./common/update";
import { validationKey } from "./common/validation";
import { photoInput, uploadedPhotoSchema } from "./file";
import { foodFieldsSchema, foodFormSchema } from "./food";
import { foodIdsSchema } from "./food-data";
import { richTextCodec, richTextSchema } from "./rich-text";

/** The ingredient that this one comes from, as lemon juice comes from a lemon. */
export const partOfSchema = z.strictObject({
	ingredientId: idField("ingredients", "The _id of the whole"),
	/** How much of it one whole gives. */
	gramsPerWhole: z
		.number()
		.positive(validationKey("number_invalid"))
		.optional()
		.describe("How many grams of this one whole gives"),
});

const ingredientFieldsSchema = foodFieldsSchema
	.extend(scalingFieldsSchema.shape)
	.extend({
		partOf: partOfSchema
			.optional()
			.describe("What it comes from, as lemon juice comes from a lemon"),
		notes: localized(richTextSchema).optional(),
	});

/** What people enter about an ingredient. */
const enteredIngredientSchema = ingredientFieldsSchema.extend({
	photo: uploadedPhotoSchema.optional(),
});
export type EnteredIngredient = z.infer<typeof enteredIngredientSchema>;

export const createIngredientSchema = enteredIngredientSchema.extend({
	/** The food that the ingredient is made from, to link them. */
	foodId: idField("foods").optional(),
});
export const updateIngredientSchema = updateSchemaOf(enteredIngredientSchema);

/** How many the AI can change or archive at once. */
const MANY = 50;
export const updateIngredientsSchema = z.object({
	changes: updateIngredientSchema
		.omit({ photo: true })
		.extend({ ingredientId: idField("ingredients", "The _id of it") })
		.array()
		.min(1)
		.max(MANY)
		.describe(
			"One entry for each ingredient, with only the fields that change",
		),
});
export const archiveIngredientsSchema = z.object({
	ingredientIds: idField("ingredients")
		.array()
		.min(1)
		.max(MANY)
		.describe("The _id of each ingredient"),
});

export const ingredientSchema = searchableSchema
	.extend(ingredientFieldsSchema.shape)
	.extend(namedSchema.shape)
	.extend(archivableSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		foodIds: foodIdsSchema.optional(),
		photoId: idField("files").optional(),
	});

/** An ingredient on its own page. */
export const shownIngredientSchema = ingredientFieldsSchema
	.extend(ingredientSchema.pick({ archivedAt: true, foodIds: true }).shape)
	.extend(authorsSchema.shape)
	.extend({ _id: idField("ingredients"), photoUrl: z.string().optional() });
export type ShownIngredient = z.infer<typeof shownIngredientSchema>;

/** An ingredient in the list, with what the list shows, filters and sorts by. */
export const ingredientRowSchema = ingredientSchema
	.pick({
		name: true,
		category: true,
		nutrition: true,
		archivedAt: true,
		updatedAt: true,
	})
	.extend({
		_id: idField("ingredients"),
		_creationTime: z.number(),
		photoUrl: z.string().optional(),
	});
export type IngredientRow = z.infer<typeof ingredientRowSchema>;

/** For the badge of an ingredient and its preview. */
export const previewedIngredientSchema = shownIngredientSchema.pick({
	_id: true,
	name: true,
	pluralName: true,
	category: true,
	nutrition: true,
	gramsPerMl: true,
	measures: true,
	scaling: true,
	isWholeOnly: true,
	archivedAt: true,
	photoUrl: true,
});
export type PreviewedIngredient = z.infer<typeof previewedIngredientSchema>;

/** For pickers, and the hint that an ingredient exists already. */
export const ingredientNameSchema = shownIngredientSchema.pick({
	_id: true,
	name: true,
});

/** What a typed line of a recipe needs to know about its ingredient. */
export const matchedIngredientSchema = previewedIngredientSchema.pick({
	_id: true,
	name: true,
	gramsPerMl: true,
	measures: true,
});
export type MatchedIngredient = z.infer<typeof matchedIngredientSchema>;

/** What a starter food knows about an ingredient that the workspace doesn't have yet. */
export const matchedFoodSchema = foodFieldsSchema.pick({
	name: true,
	category: true,
	gramsPerMl: true,
});
export type MatchedFood = z.infer<typeof matchedFoodSchema>;

export const findIngredientSchema = z.object({
	names: z.array(z.string().max(100)).max(languageSchema.options.length),
	/** The one that is being edited. */
	except: idField("ingredients").optional(),
});

/** Many names at once, such as those of a whole recipe. */
export const findIngredientsSchema = z.object({
	names: z
		.array(z.string().trim().min(1).max(100))
		.min(1)
		.max(50)
		.describe("Every name to look for, in the language of the text"),
});
export const foundIngredientsSchema = z.object({
	name: z.string(),
	matches: ingredientNameSchema.array(),
});

/** The names in a list of ingredients that someone pastes. */
export const matchedNamesSchema = z.array(z.string().max(200)).max(100);

export const ingredientFormSchema = foodFormSchema
	.extend(scalingFieldsSchema.shape)
	.extend({
		photo: photoInput,
		partOf: filledInput(
			z.object({
				ingredientId: partOfSchema.shape.ingredientId.optional(),
				gramsPerWhole: numberInput.optional(),
			}),
			ingredientFieldsSchema.shape.partOf,
		),
		notes: localizedInput(richTextCodec, ingredientFieldsSchema.shape.notes),
	});
