import { z } from "zod";
import { idField } from "./id";

export const ingredientItemSchema = z.strictObject({
	ingredientId: idField("ingredients"),
});

export const recipeItemSchema = z.strictObject({
	recipeId: idField("recipes"),
});

/** Something to buy that isn't an ingredient, such as matches. */
export const articleItemSchema = z.strictObject({
	articleId: idField("articles"),
});

/** What can be cooked with or served: exactly one of these. */
export const itemSchema = z.union([ingredientItemSchema, recipeItemSchema]);
export type Item = z.infer<typeof itemSchema>;
