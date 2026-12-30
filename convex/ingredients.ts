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
	shownIngredientSchema,
	updateIngredientSchema,
} from "#/lib/schemas/ingredient";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import {
	archiveIngredient,
	createIngredient,
	findIngredient,
	getIngredient,
	listIngredients,
	requireIngredient,
	restoreIngredient,
	updateIngredient,
} from "./lib/ingredients";

const ingredientId = idField("ingredients");

export const list = workspaceQuery({
	args: listArgsOf(ingredientList).extend({ language: languageSchema }),
	returns: pageOf(ingredientRowSchema),
	handler: (ctx, args) => listIngredients(ctx, ctx.workspace, args),
});

export const get = workspaceQuery({
	// From the address, so it can be any text.
	args: { id: z.string() },
	returns: shownIngredientSchema.nullable(),
	handler: (ctx, { id }) => getIngredient(ctx, ctx.workspace, id),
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
		await updateIngredient(ctx, ingredient, changes);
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
