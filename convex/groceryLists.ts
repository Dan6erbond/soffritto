import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import {
	createGroceryListSchema,
	listedGroceryListSchema,
	updateGroceryListSchema,
} from "#/lib/schemas/grocery";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import {
	archiveGroceryList,
	createGroceryList,
	listArchivedGroceryLists,
	listGroceryLists,
	requireGroceryList,
	restoreGroceryList,
	sortGroceryLists,
	updateGroceryList,
} from "./lib/grocery_lists";

const listId = idField("groceryLists");

/** In the order of the workspace. The first one is the default. */
export const list = workspaceQuery({
	args: {},
	returns: z.array(listedGroceryListSchema),
	handler: (ctx) => listGroceryLists(ctx, ctx.workspace),
});

export const listArchived = workspaceQuery({
	args: {},
	returns: z.array(listedGroceryListSchema),
	handler: (ctx) => listArchivedGroceryLists(ctx, ctx.workspace),
});

export const create = workspaceMutation({
	args: createGroceryListSchema,
	returns: listId,
	handler: (ctx, { name }) => createGroceryList(ctx, ctx.workspace, name),
});

export const update = workspaceMutation({
	args: updateGroceryListSchema.extend({ listId }),
	returns: z.null(),
	handler: async (ctx, { listId, ...changes }) => {
		const list = await requireGroceryList(ctx, ctx.workspace, listId);
		await updateGroceryList(ctx, list, changes);
		return null;
	},
});

export const sort = workspaceMutation({
	args: { order: z.array(listId).max(100) },
	returns: z.null(),
	handler: async (ctx, { order }) => {
		await sortGroceryLists(ctx, ctx.workspace, order);
		return null;
	},
});

export const archive = workspaceMutation({
	args: { listId },
	returns: z.null(),
	handler: async (ctx, { listId }) => {
		const list = await requireGroceryList(ctx, ctx.workspace, listId);
		await archiveGroceryList(ctx, ctx.workspace, list);
		return null;
	},
});

export const restore = workspaceMutation({
	args: { listId },
	returns: z.null(),
	handler: async (ctx, { listId }) => {
		const list = await requireGroceryList(ctx, ctx.workspace, listId);
		await restoreGroceryList(ctx, ctx.workspace, list);
		return null;
	},
});
