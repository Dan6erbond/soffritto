import { z } from "zod";
import {
	listArgsOf,
	offerArgsSchema,
	pageOf,
	paginationOptsSchema,
} from "#/lib/lists/query";
import { recipeList } from "#/lib/lists/recipes";
import { idField } from "#/lib/schemas/common/id";
import { itemSchema } from "#/lib/schemas/common/item";
import { languageSchema } from "#/lib/schemas/common/localized";
import {
	comparedVersionSchema,
	versionIdSchema,
	versionSchema,
} from "#/lib/schemas/history";
import { matchedNamesSchema } from "#/lib/schemas/ingredient";
import {
	createRecipeSchema,
	matchedRecipeSchema,
	previewedRecipeSchema,
	recipeNameSchema,
	recipeRowSchema,
	shownRecipeSchema,
	updateRecipeSchema,
} from "#/lib/schemas/recipe";
import {
	internalMutation,
	recipeMutation,
	recipeQuery,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";
import { recipeHistory } from "./lib/recipe_history";
import { refreshRecipeSearch } from "./lib/recipe_search";
import { listRecipesWith } from "./lib/recipe_uses";
import {
	archiveRecipe,
	createRecipe,
	getRecipe,
	listRecipes,
	matchRecipes,
	offerRecipes,
	previewRecipe,
	restoreRecipe,
	showRecipe,
	updateRecipe,
	withName,
} from "./lib/recipes";

const recipeListArgs = listArgsOf(recipeList);

export const list = workspaceQuery({
	args: recipeListArgs.extend({ language: languageSchema }),
	returns: pageOf(recipeRowSchema),
	handler: (ctx, args) => listRecipes(ctx, ctx.workspace, args),
});

export const get = workspaceQuery({
	// From the address, so it can be any text.
	args: { id: z.string() },
	returns: shownRecipeSchema.nullable(),
	handler: async (ctx, { id }) => {
		const recipe = await getRecipe(ctx, ctx.workspace, id);
		return recipe && showRecipe(ctx, ctx.workspace, recipe);
	},
});

export const preview = workspaceQuery({
	// From a mention in a text, so it can be any text.
	args: { id: z.string() },
	returns: previewedRecipeSchema.nullable(),
	handler: (ctx, { id }) => previewRecipe(ctx, ctx.workspace, id),
});

export const search = workspaceQuery({
	args: offerArgsSchema.extend({ language: languageSchema }),
	returns: pageOf(recipeNameSchema),
	handler: (ctx, args) => offerRecipes(ctx, ctx.workspace, args),
});

/** The recipes that typed lines mean, by their title. */
export const match = workspaceQuery({
	args: { names: matchedNamesSchema },
	returns: z.array(matchedRecipeSchema.nullable()),
	handler: (ctx, { names }) => matchRecipes(ctx, ctx.workspace, names),
});

/** The recipes that use an ingredient or another recipe. */
export const listWith = workspaceQuery({
	args: { item: itemSchema },
	returns: z.array(recipeNameSchema),
	handler: async (ctx, { item }) => {
		const recipes = await listRecipesWith(ctx, ctx.workspace, item);
		return recipes.map(withName);
	},
});

export const create = workspaceMutation({
	args: createRecipeSchema,
	returns: idField("recipes"),
	handler: (ctx, values) => createRecipe(ctx, ctx.workspace, values),
});

export const update = recipeMutation({
	args: updateRecipeSchema,
	returns: z.null(),
	handler: async (ctx, changes) => {
		await updateRecipe(ctx, ctx.workspace, ctx.recipe, changes);
		return null;
	},
});

export const archive = recipeMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await archiveRecipe(ctx, ctx.recipe);
		return null;
	},
});

export const restore = recipeMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await restoreRecipe(ctx, ctx.recipe);
		return null;
	},
});

export const listVersions = recipeQuery({
	args: { paginationOpts: paginationOptsSchema },
	returns: pageOf(versionSchema),
	handler: (ctx, { paginationOpts }) =>
		recipeHistory.list(ctx, ctx.recipe, paginationOpts),
});

export const compareVersion = recipeQuery({
	args: { version: versionIdSchema },
	returns: comparedVersionSchema(shownRecipeSchema).nullable(),
	handler: (ctx, { version }) =>
		recipeHistory.compare(ctx, ctx.workspace, ctx.recipe, version),
});

export const restoreVersion = recipeMutation({
	args: { version: versionIdSchema },
	returns: z.null(),
	handler: async (ctx, { version }) => {
		await recipeHistory.restore(ctx, ctx.workspace, ctx.recipe, version);
		return null;
	},
});

/** Fills `searchText` again after an ingredient, a recipe or a tag got another name. */
export const refreshSearch = internalMutation({
	args: {
		workspaceId: idField("workspaces"),
		/** Only the recipes with this in them. */
		item: itemSchema.optional(),
		cursor: z.string().optional(),
	},
	returns: z.null(),
	handler: async (ctx, args) => {
		await refreshRecipeSearch(ctx, args);
		return null;
	},
});
