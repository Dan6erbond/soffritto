"use node";

import {
	pageTextSchema,
	recipePageSchema,
	recipeUrlSchema,
} from "#/lib/schemas/recipe-draft";
import { internalAction } from "./lib/functions";
import { readRecipePage, readRecipePageText } from "./lib/recipe_pages";

export const read = internalAction({
	args: { url: recipeUrlSchema },
	returns: recipePageSchema,
	handler: (_ctx, { url }) => readRecipePage(url),
});

export const readText = internalAction({
	args: { url: recipeUrlSchema },
	returns: pageTextSchema,
	handler: (_ctx, { url }) => readRecipePageText(url),
});
