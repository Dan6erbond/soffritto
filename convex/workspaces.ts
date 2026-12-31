import { z } from "zod";
import {
	memberWorkspaceSchema,
	newWorkspaceSchema,
	updateCategoryOrderSchema,
	updateMeasureRegionSchema,
	updateWorkspaceSchema,
	workspaceSchema,
} from "#/lib/schemas/workspace";
import {
	authedMutation,
	authedQuery,
	workspaceMutation,
} from "./lib/functions";
import {
	createWorkspace,
	getMyWorkspace,
	listMyWorkspaces,
	updateWorkspace,
} from "./lib/workspaces";

export const list = authedQuery({
	args: {},
	returns: z.array(memberWorkspaceSchema),
	handler: (ctx) => listMyWorkspaces(ctx),
});

export const getBySlug = authedQuery({
	args: workspaceSchema.pick({ slug: true }),
	returns: memberWorkspaceSchema.nullable(),
	handler: (ctx, { slug }) => getMyWorkspace(ctx, slug),
});

export const create = authedMutation({
	args: newWorkspaceSchema,
	returns: workspaceSchema.shape.slug,
	handler: (ctx, values) => createWorkspace(ctx, values),
});

export const update = workspaceMutation({
	allow: "workspace.rename",
	args: updateWorkspaceSchema,
	returns: z.null(),
	handler: async (ctx, changes) => {
		await updateWorkspace(ctx, ctx.workspace, changes);
		return null;
	},
});

export const updateCategoryOrder = workspaceMutation({
	args: updateCategoryOrderSchema,
	returns: z.null(),
	handler: async (ctx, changes) => {
		await updateWorkspace(ctx, ctx.workspace, changes);
		return null;
	},
});

export const updateMeasureRegion = workspaceMutation({
	args: updateMeasureRegionSchema,
	returns: z.null(),
	handler: async (ctx, changes) => {
		await updateWorkspace(ctx, ctx.workspace, changes);
		return null;
	},
});
