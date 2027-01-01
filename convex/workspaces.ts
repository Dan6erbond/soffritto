import { z } from "zod";
import { onboardingStepSchema } from "#/lib/schemas/onboarding";
import {
	memberWorkspaceSchema,
	newWorkspaceSchema,
	updateCategoryOrderSchema,
	updateImportTagsSchema,
	updateMeasureRegionSchema,
	updateWorkspaceSchema,
	workspaceAccessSchema,
	workspaceSchema,
} from "#/lib/schemas/workspace";
import {
	authedMutation,
	authedQuery,
	internalWorkspaceQuery,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";
import { listOnboardingSteps } from "./lib/onboarding";
import {
	asSeenBy,
	createWorkspace,
	completeOnboarding as finishOnboarding,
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

/** For `workspaceAction`, which can't read the database itself. */
export const access = internalWorkspaceQuery({
	args: {},
	returns: workspaceAccessSchema,
	handler: ({ user, workspace, member }) => ({
		user,
		workspace: asSeenBy(member, workspace),
	}),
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

export const updateImportTags = workspaceMutation({
	allow: "workspace.importTags",
	args: updateImportTagsSchema,
	returns: z.null(),
	handler: async (ctx, changes) => {
		await updateWorkspace(ctx, ctx.workspace, changes);
		return null;
	},
});

export const onboardingSteps = workspaceQuery({
	allow: "workspace.onboard",
	args: {},
	returns: onboardingStepSchema.array(),
	handler: (ctx) => listOnboardingSteps(ctx),
});

export const completeOnboarding = workspaceMutation({
	allow: "workspace.onboard",
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await finishOnboarding(ctx, ctx.workspace);
		return null;
	},
});
