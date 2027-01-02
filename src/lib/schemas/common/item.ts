import { z } from "zod";
import { idField } from "./id";

export const ingredientItemSchema = z.strictObject({
	ingredientId: idField("ingredients"),
});

export const recipeItemSchema = z.strictObject({
	recipeId: idField("recipes"),
});

/** What can be cooked with, bought or served: exactly one of these. */
export const itemSchema = z.union([ingredientItemSchema, recipeItemSchema]);
export type Item = z.infer<typeof itemSchema>;
