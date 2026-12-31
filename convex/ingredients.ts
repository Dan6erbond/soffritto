import { z } from "zod";
import { ingredientList } from "#/lib/lists/ingredients";
import { listArgsOf, pageOf } from "#/lib/lists/query";
import { idField } from "#/lib/schemas/common/id";
import { languageSchema } from "#/lib/schemas/common/localized";
import { suggestedFoodSchema } from "#/lib/schemas/food-data";
import {
	createIngredientSchema,
	findIngredientSchema,
	ingredientNameSchema,
	ingredientRowSchema,
	matchedFoodSchema,
	matchedIngredientSchema,
	matchedNamesSchema,
	previewedIngredientSchema,
	shownIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import { hasFoods as foodsExist, requireFood } from "./lib/foods";
import {
	internalAction,
	jobMutation,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";
import {
	archiveIngredient,
	countNewFoods as countFoodsToAdd,
	createIngredient,
	findIngredient,
	listIngredientsWithPhotos,
	matchFoods as listMatchedFoods,
	suggestFoods as listSuggestedFoods,
	matchIngredients,
	offerIngredients,
	pickFood,
	previewIngredient,
	requireIngredient,
	restoreIngredient,
	runAddingFoods,
	addFoodBatch as saveFoodBatch,
	showIngredient,
	startAddingFoods,
	updateIngredient,
} from "./lib/ingredients";
import { listUsedIngredients } from "./lib/recipe_uses";
import { getWorkspace } from "./lib/workspaces";

const ingredientId = idField("ingredients");
const ingredientListArgs = listArgsOf(ingredientList);

export const list = workspaceQuery({
	args: ingredientListArgs.extend({ language: languageSchema }),
	returns: pageOf(ingredientRowSchema),
	handler: (ctx, args) => listIngredientsWithPhotos(ctx, ctx.workspace, args),
});

export const get = workspaceQuery({
	// From the address, so it can be any text.
	args: { id: z.string() },
	returns: shownIngredientSchema.nullable(),
	handler: (ctx, { id }) => showIngredient(ctx, ctx.workspace, id),
});

export const preview = workspaceQuery({
	// From a mention in a text, so it can be any text.
	args: { id: z.string() },
	returns: previewedIngredientSchema.nullable(),
	handler: (ctx, { id }) => previewIngredient(ctx, ctx.workspace, id),
});

export const search = workspaceQuery({
	args: { text: ingredientListArgs.shape.search, language: languageSchema },
	returns: z.array(ingredientNameSchema),
	handler: (ctx, args) => offerIngredients(ctx, ctx.workspace, args),
});

export const find = workspaceQuery({
	args: findIngredientSchema,
	returns: ingredientNameSchema.nullable(),
	handler: (ctx, args) => findIngredient(ctx, ctx.workspace, args),
});

export const match = workspaceQuery({
	args: { names: matchedNamesSchema },
	returns: z.array(matchedIngredientSchema.nullable()),
	handler: (ctx, { names }) => matchIngredients(ctx, ctx.workspace, names),
});

/** The starter foods for names that no ingredient has. */
export const matchFoods = workspaceQuery({
	args: { names: matchedNamesSchema, language: languageSchema },
	returns: z.array(matchedFoodSchema.nullable()),
	handler: (ctx, { names, language }) => listMatchedFoods(ctx, names, language),
});

/** The ones that are in any recipe, to filter recipes by. */
export const listUsed = workspaceQuery({
	args: {},
	returns: z.array(ingredientNameSchema),
	handler: (ctx) => listUsedIngredients(ctx, ctx.workspace),
});

export const create = workspaceMutation({
	args: createIngredientSchema,
	returns: ingredientId,
	handler: async (ctx, { foodId, ...values }) =>
		createIngredient(
			ctx,
			ctx.workspace,
			values,
			foodId && (await requireFood(ctx, foodId)),
		),
});

export const suggestFoods = workspaceQuery({
	args: { text: z.string().max(100) },
	returns: suggestedFoodSchema.array(),
	handler: (ctx, { text }) => listSuggestedFoods(ctx, ctx.workspace, text),
});

/** Picks a food as an ingredient, which copies it if the workspace doesn't have it. */
export const addFood = workspaceMutation({
	args: { foodId: idField("foods") },
	returns: ingredientId,
	handler: async (ctx, { foodId }) =>
		pickFood(ctx, ctx.workspace, await requireFood(ctx, foodId)),
});

/** Whether there are foods to add at all. Cheap, unlike `countNewFoods`. */
export const hasFoods = workspaceQuery({
	args: {},
	returns: z.boolean(),
	handler: (ctx) => foodsExist(ctx),
});

export const countNewFoods = workspaceQuery({
	args: {},
	returns: z.number(),
	handler: (ctx) => countFoodsToAdd(ctx, ctx.workspace),
});

export const addAllFoods = workspaceMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await startAddingFoods(ctx, ctx.workspace);
		return null;
	},
});

const addFoodsArgs = z.object({ workspaceId: idField("workspaces") });

export const runAddAllFoods = internalAction({
	args: addFoodsArgs.extend({ startedBy: z.string() }),
	returns: z.null(),
	handler: async (ctx, job) => {
		await runAddingFoods(ctx, job);
		return null;
	},
});

export const addFoodBatch = jobMutation({
	args: addFoodsArgs.extend({ cursor: z.string().nullable() }),
	returns: z.string().nullable(),
	handler: async (ctx, { workspaceId, cursor }) =>
		saveFoodBatch(ctx, await getWorkspace(ctx, workspaceId), cursor),
});

export const update = workspaceMutation({
	args: updateIngredientSchema.extend({ ingredientId }),
	returns: z.null(),
	handler: async (ctx, { ingredientId, ...changes }) => {
		const ingredient = await requireIngredient(
			ctx,
			ctx.workspace,
			ingredientId,
		);
		await updateIngredient(ctx, ctx.workspace, ingredient, changes);
		return null;
	},
});

export const archive = workspaceMutation({
	args: { ingredientId },
	returns: z.null(),
	handler: async (ctx, { ingredientId }) => {
		await archiveIngredient(
			ctx,
			await requireIngredient(ctx, ctx.workspace, ingredientId),
		);
		return null;
	},
});

export const restore = workspaceMutation({
	args: { ingredientId },
	returns: z.null(),
	handler: async (ctx, { ingredientId }) => {
		await restoreIngredient(
			ctx,
			await requireIngredient(ctx, ctx.workspace, ingredientId),
		);
		return null;
	},
});
