import { z } from "zod";
import { archivableSchema } from "./common/archivable";
import { idField } from "./common/id";
import { languageSchema, localized, localizedInput } from "./common/localized";
import { namedSchema } from "./common/named";
import { searchableSchema } from "./common/searchable";
import { updateSchemaOf } from "./common/update";
import { foodFieldsSchema, foodFormSchema } from "./food";
import { foodIdsSchema } from "./food-data";
import { richTextCodec, richTextSchema } from "./rich-text";

/** What people enter about an ingredient. */
export const ingredientFieldsSchema = foodFieldsSchema.extend({
	notes: localized(richTextSchema).optional(),
});
export type IngredientFields = z.infer<typeof ingredientFieldsSchema>;

export const createIngredientSchema = ingredientFieldsSchema.extend({
	/** The food that the ingredient is made from, to link them. */
	foodId: idField("foods").optional(),
});
export const updateIngredientSchema = updateSchemaOf(ingredientFieldsSchema);

export const ingredientSchema = searchableSchema
	.extend(ingredientFieldsSchema.shape)
	.extend(namedSchema.shape)
	.extend(archivableSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		foodIds: foodIdsSchema.optional(),
	});

/** An ingredient on its own page. */
export const shownIngredientSchema = ingredientFieldsSchema
	.extend(ingredientSchema.pick({ archivedAt: true, foodIds: true }).shape)
	.extend({ _id: idField("ingredients") });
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
	.extend({ _id: idField("ingredients"), _creationTime: z.number() });
export type IngredientRow = z.infer<typeof ingredientRowSchema>;

/** For the hint that an ingredient exists already. */
export const ingredientNameSchema = shownIngredientSchema.pick({
	_id: true,
	name: true,
});

export const findIngredientSchema = z.object({
	names: z.array(z.string().max(100)).max(languageSchema.options.length),
	/** The one that is being edited. */
	except: idField("ingredients").optional(),
});

export const ingredientFormSchema = foodFormSchema.extend({
	notes: localizedInput(richTextCodec, ingredientFieldsSchema.shape.notes),
});
