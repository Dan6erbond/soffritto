"use node";

import { recipePageSchema, recipeUrlSchema } from "#/lib/schemas/recipe-draft";
import { internalAction } from "./lib/functions";
import { readRecipePage } from "./lib/recipe_pages";

export const read = internalAction({
	args: { url: recipeUrlSchema },
	returns: recipePageSchema,
	handler: (_ctx, { url }) => readRecipePage(url),
});
