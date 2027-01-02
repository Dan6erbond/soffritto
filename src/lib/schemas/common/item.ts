import { z } from "zod";
import { idField } from "./id";

export const ingredientItemSchema = z.strictObject({
	ingredientId: idField("ingredients", "The _id of an existing ingredient"),
});

export const recipeItemSchema = z.strictObject({
	recipeId: idField("recipes", "The _id of an existing recipe"),
});

/** What can be cooked with, bought or served: exactly one of these. */
export const itemSchema = z.union([ingredientItemSchema, recipeItemSchema]);
export type Item = z.infer<typeof itemSchema>;
