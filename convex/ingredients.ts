import { z } from "zod";
import { ingredientList } from "#/lib/lists/ingredients";
import { listArgsOf, pageOf } from "#/lib/lists/query";
import { idField } from "#/lib/schemas/common/id";
import { languageSchema } from "#/lib/schemas/common/localized";
import {
	createIngredientSchema,
	findIngredientSchema,
	ingredientNameSchema,
	ingredientRowSchema,
	previewedIngredientSchema,
	shownIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import {
	archiveIngredient,
	createIngredient,
	findIngredient,
	listIngredientsWithPhotos,
	offerIngredients,
	requireIngredient,
	restoreIngredient,
	showIngredient,
	updateIngredient,
} from "./lib/ingredients";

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
	handler: (ctx, { id }) => showIngredient(ctx, ctx.workspace, id),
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

export const create = workspaceMutation({
	args: createIngredientSchema,
	returns: ingredientId,
	handler: (ctx, values) => createIngredient(ctx, ctx.workspace, values),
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
