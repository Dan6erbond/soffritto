import { z } from "zod";
import { amountSchema } from "./common/amount";
import { archivableSchema } from "./common/archivable";
import { auditableSchema } from "./common/auditable";
import { authorsSchema } from "./common/authors";
import { idField } from "./common/id";
import { articleItemSchema, ingredientItemSchema } from "./common/item";
import { localized } from "./common/localized";
import { namedSchema } from "./common/named";
import { searchableSchema } from "./common/searchable";
import { shoppingFieldsSchema } from "./common/shopping";
import { updateSchemaOf } from "./common/update";
import { groceryCategorySchema } from "./grocery-category";
import { partOfSchema, previewedIngredientSchema } from "./ingredient";
import { shortText } from "./recipe";

const articleFieldsSchema = shoppingFieldsSchema.extend({
	name: shortText,
	category: groceryCategorySchema,
});

/** Anything to buy that isn't an ingredient. Its `searchText` also keeps the names apart. */
export const articleSchema = searchableSchema
	.extend(archivableSchema.shape)
	.extend(articleFieldsSchema.shape)
	.extend({ workspaceId: idField("workspaces") });
export const updateArticleSchema = updateSchemaOf(articleFieldsSchema);

/** What can be on a list: exactly one of these. */
export const groceryThingSchema = z.union([
	ingredientItemSchema,
	articleItemSchema,
]);
export type GroceryThing = z.infer<typeof groceryThingSchema>;

/** One row for everything that people can put on a list. Only triggers write it. */
export const groceryChoiceSchema = z.object({
	workspaceId: idField("workspaces"),
	item: groceryThingSchema,
	category: groceryCategorySchema,
	isStaple: z.boolean(),
	sortName: namedSchema.shape.sortName.unwrap(),
	searchText: z.string(),
	archivedAt: z.number().optional(),
});

const groceryListFieldsSchema = z.object({
	/** Missing for the first list until someone names it. The interface then names it. */
	name: shortText.optional(),
	/** Missing for the order of the workspace. */
	categoryOrder: z.array(groceryCategorySchema).optional(),
});

export const groceryListSchema = auditableSchema
	.extend(archivableSchema.shape)
	.extend(groceryListFieldsSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		/** The lowest one is the default list. */
		position: z.number(),
	});
export const createGroceryListSchema = z.object({ name: shortText });
export const updateGroceryListSchema = updateSchemaOf(
	groceryListFieldsSchema.extend({ name: shortText }),
);

export const listedGroceryListSchema = groceryListSchema
	.pick({ name: true, categoryOrder: true, archivedAt: true })
	.extend({ _id: idField("groceryLists") });
export type ListedGroceryList = z.infer<typeof listedGroceryListSchema>;

/** Made on the device, so that a change that arrives twice has no effect. */
const clientIdSchema = z.string().min(1).max(100);

/** One reason to buy something, with its exact amount. */
export const groceryNeedSchema = z.object({
	id: clientIdSchema,
	amount: amountSchema.optional(),
	recipeId: idField("recipes").optional(),
	/** Which part is needed, such as the juice of a lemon. */
	partId: idField("ingredients").optional(),
});
export type GroceryNeed = z.infer<typeof groceryNeedSchema>;

export const MAX_NEEDS = 50;

/** One card on a list. */
export const groceryItemSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	listId: idField("groceryLists"),
	clientId: clientIdSchema,
	item: groceryThingSchema,
	/** Such as "red" or "organic". Other details make another card. */
	details: z.array(shortText).max(10),
	needs: z.array(groceryNeedSchema).max(MAX_NEEDS),
	/** Since when it's on the list. Missing once it was bought or removed. */
	addedAt: z.number().optional(),
	/** When it was last put on the list or taken off it, which sorts the recent things. */
	lastUsedAt: z.number(),
});

export const addGrocerySchema = groceryItemSchema
	.pick({ clientId: true, details: true })
	.extend({
		/**
		 * A starter food becomes an ingredient. A name finds the ingredient or article called
		 * that, or creates an article.
		 */
		item: z.union([
			groceryThingSchema,
			z.strictObject({ foodId: idField("foods") }),
			z.strictObject({ name: shortText }),
		]),
		/** Missing for the usual list. */
		listId: groceryItemSchema.shape.listId.optional(),
		need: groceryNeedSchema,
	});
export type AddGrocery = z.infer<typeof addGrocerySchema>;
export const addGroceriesSchema = z.array(addGrocerySchema).max(50);

export const updateGrocerySchema = updateSchemaOf(
	groceryItemSchema.pick({ listId: true, details: true, needs: true }),
).extend({
	/** Also makes the list the usual one of the ingredient or article. */
	isUsualList: z.boolean().optional(),
});

/** What the total of a card has to know about a part, such as lemon juice. */
export const groceryPartSchema = previewedIngredientSchema
	.pick({ _id: true, name: true, gramsPerMl: true, measures: true })
	.extend(partOfSchema.pick({ gramsPerWhole: true }).shape);
export type GroceryPart = z.infer<typeof groceryPartSchema>;

/** Something that can go on a list, as people see it when they pick it. */
export const pickedGrocerySchema = groceryItemSchema
	.pick({ item: true })
	.extend(
		previewedIngredientSchema.pick({
			name: true,
			pluralName: true,
			gramsPerMl: true,
			measures: true,
			isWholeOnly: true,
			photoUrl: true,
		}).shape,
	)
	.extend({ category: groceryCategorySchema });
export type PickedGrocery = z.infer<typeof pickedGrocerySchema>;

/** A card with everything it shows. */
export const shownGrocerySchema = groceryItemSchema
	.pick({
		listId: true,
		clientId: true,
		details: true,
		needs: true,
		addedAt: true,
	})
	.extend(authorsSchema.shape)
	.extend(pickedGrocerySchema.shape)
	.extend({
		/** The recipes and parts that the needs name. */
		recipes: z.array(
			z.object({ _id: idField("recipes"), title: localized(z.string()) }),
		),
		parts: z.array(groceryPartSchema),
	});
export type ShownGrocery = z.infer<typeof shownGrocerySchema>;

/** What fits a name that someone types, and the cards that the list ever had for it. */
export const foundGroceriesSchema = z.object({
	things: z.array(pickedGrocerySchema),
	cards: z.array(shownGrocerySchema),
});
export type FoundGroceries = z.infer<typeof foundGroceriesSchema>;

export const openCountSchema = z.object({
	listId: idField("groceryLists"),
	count: z.number(),
});
