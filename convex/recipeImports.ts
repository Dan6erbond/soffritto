import { z } from "zod";
import { chatRunIdSchema } from "#/lib/schemas/chat";
import { idField } from "#/lib/schemas/common/id";
import {
	retryRecipeImportSchema,
	shownRecipeImportSchema,
	startRecipeImportSchema,
} from "#/lib/schemas/recipe-draft";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import {
	getRecipeImport,
	retryRecipeImport,
	startRecipeImport,
} from "./lib/recipe_imports";

const importIdSchema = z.object({ importId: idField("chats") });
const startedImportSchema = importIdSchema.extend(chatRunIdSchema.shape);

export const start = workspaceMutation({
	args: startRecipeImportSchema,
	returns: startedImportSchema,
	handler: (ctx, args) => startRecipeImport(ctx, ctx.workspace, args),
});

export const retry = workspaceMutation({
	args: retryRecipeImportSchema,
	returns: startedImportSchema,
	handler: (ctx, args) => retryRecipeImport(ctx, ctx.workspace, args),
});

export const get = workspaceQuery({
	args: importIdSchema,
	returns: shownRecipeImportSchema.nullable(),
	handler: (ctx, { importId }) => getRecipeImport(ctx, ctx.workspace, importId),
});
