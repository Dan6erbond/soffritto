import { z } from "zod";
import { idField } from "./common/id";
import { languageSchema, localized, localizedInput } from "./common/localized";
import { searchableSchema } from "./common/searchable";
import { updateSchemaOf } from "./common/update";
import { foodFieldsSchema, foodFormSchema, foodSortNameSchema } from "./food";
import { richTextCodec, richTextSchema } from "./rich-text";

/** What people enter about an ingredient. */
export const createIngredientSchema = foodFieldsSchema.extend({
	notes: localized(richTextSchema).optional(),
});
export const updateIngredientSchema = updateSchemaOf(createIngredientSchema);

export const ingredientSchema = searchableSchema
	.extend(createIngredientSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		/** Archived ones are hidden, but what points to them keeps working. */
		archivedAt: z.number().optional(),
		/** Filled by a trigger, right after the record is saved. See `convex/lib/search.ts`. */
		sortName: foodSortNameSchema.optional(),
	});

/** An ingredient on its own page. */
export const shownIngredientSchema = createIngredientSchema
	.extend(ingredientSchema.pick({ archivedAt: true }).shape)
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
	notes: localizedInput(richTextCodec, createIngredientSchema.shape.notes),
});
