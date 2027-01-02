import { defineWorkflow, type WorkflowCtx } from "@convex-dev/workflow";
import { type ObjectType, v } from "convex/values";
import {
	customCtx,
	customMutation,
	NoOp,
} from "convex-helpers/server/customFunctions";
import {
	zCustomAction,
	zCustomMutation,
	zCustomQuery,
	zodOutputToConvex,
} from "convex-helpers/server/zod4";
import { jobState } from "#/lib/jobs";
import { can, isAdmin, type Permission } from "#/lib/permissions";
import { type FoodSource, foodSourceSchema } from "#/lib/schemas/food-data";
import type { WorkspaceAccess } from "#/lib/schemas/workspace";
import { components, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import {
	type ActionCtx,
	action,
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
	internalAction as rawInternalAction,
	internalMutation as rawInternalMutation,
	internalQuery as rawInternalQuery,
} from "../_generated/server";
import { archiver, withAudit } from "./audit";
import type { AuthedMutationCtx, AuthedQueryCtx } from "./context";
import { fail } from "./errors";
import { getJob } from "./jobs";
import { requireRecipe } from "./recipes";
import { triggers } from "./triggers";
import { requireToolCall, type ToolCall, withUndo } from "./undo";
import { getCurrentUser } from "./users";
import { requireWorkspace } from "./workspaces";

async function authedQueryCtx(ctx: QueryCtx): Promise<AuthedQueryCtx> {
	const user = (await getCurrentUser(ctx)) ?? fail("not_signed_in");
	return { ...ctx, user };
}

async function authedMutationCtx(
	ctx: MutationCtx,
	call?: ToolCall,
): Promise<AuthedMutationCtx> {
	const { user } = await authedQueryCtx(ctx);
	// The audit fields first, so that what a trigger writes doesn't count as a change.
	const { db: unauditedDb } = triggers.wrapDB(ctx);
	const db = call ? withUndo(unauditedDb, user.id, call) : unauditedDb;
	const audited = [db, user.id, call?.writtenWith] as const;
	return {
		...ctx,
		...archiver(...audited),
		user,
		db: withAudit(...audited),
		unauditedDb,
	};
}

/**
 * A query that everyone may call, also without an account. Its name is long so that
 * nobody picks it by accident: return only what the whole internet may see.
 */
export const unauthenticatedQuery = zCustomQuery(query, NoOp);

/** A query that refuses to run without a signed-in user, who is in `ctx.user`. */
export const authedQuery = zCustomQuery(query, customCtx(authedQueryCtx));

/**
 * A mutation that refuses to run without a signed-in user, who is in `ctx.user`.
 * Its `ctx.db` fills in the audit fields, and so do `ctx.archive` and `ctx.restore`.
 */
export const authedMutation = zCustomMutation(
	mutation,
	customCtx((ctx: MutationCtx) => authedMutationCtx(ctx)),
);

function requireAdmin<Ctx extends AuthedQueryCtx | AuthedMutationCtx>(
	ctx: Ctx,
) {
	return isAdmin(ctx.user) ? ctx : fail("not_admin");
}

/** An `authedQuery` for the admins of the instance. */
export const adminQuery = zCustomQuery(
	query,
	customCtx(async (ctx: QueryCtx) => requireAdmin(await authedQueryCtx(ctx))),
);

/** An `authedMutation` for the admins of the instance. */
export const adminMutation = zCustomMutation(
	mutation,
	customCtx(async (ctx: MutationCtx) =>
		requireAdmin(await authedMutationCtx(ctx)),
	),
);

/**
 * A mutation that only we can run, from other functions, the dashboard or the command
 * line. It has no user, so its `ctx.db` doesn't fill in the audit fields.
 */
export const internalMutation = zCustomMutation(
	rawInternalMutation,
	customCtx(triggers.wrapDB),
);

/**
 * An `internalMutation` for `Migrations`, which declares its arguments without Zod.
 */
export const migrationMutation = customMutation(
	rawInternalMutation,
	customCtx(triggers.wrapDB),
);

/** An action that only we can run, for work that talks to other servers. */
export const internalAction = zCustomAction(rawInternalAction, NoOp);

/**
 * An `internalMutation` that another function schedules for later. What it saves counts
 * as done by `startedBy`.
 */
export const laterMutation = zCustomMutation(rawInternalMutation, {
	args: { startedBy: v.string() },
	input: async (ctx, { startedBy }) => ({
		ctx: { ...ctx, db: withAudit(triggers.wrapDB(ctx).db, startedBy) },
		args: {},
	}),
});

const jobArgs = { jobId: v.id("jobs") };

/**
 * A step of a job, which is in `ctx.job`. What it saves counts as done by whoever
 * started the job.
 */
export const jobMutation = zCustomMutation(rawInternalMutation, {
	args: jobArgs,
	input: async (ctx, { jobId }) => {
		const job = await getJob(ctx, jobId);
		if (jobState(job) !== "running") throw new Error("This job is over.");
		const db = withAudit(triggers.wrapDB(ctx).db, job.createdBy);
		return { ctx: { ...ctx, db, job }, args: {} };
	},
});

/**
 * The steps of a job, in order. A step that is done stays done, so a job goes on after
 * an interruption. `startJob` starts it.
 */
export const jobWorkflow = (
	run: (
		step: WorkflowCtx,
		job: { jobId: Id<"jobs">; source?: FoodSource },
	) => Promise<void>,
) =>
	defineWorkflow(components.workflow, {
		args: {
			...jobArgs,
			source: zodOutputToConvex(foodSourceSchema.optional()),
		},
	}).handler(run);

const workspaceArgs = { workspaceId: v.id("workspaces") };
const toolCallArgs = { runId: v.id("chatRuns"), toolCallId: v.string() };
type WorkspaceOptions = {
	/** What the member's role must permit. Left out, every member may call it. */
	allow?: Permission;
};

const forWorkspaceQuery = {
	args: workspaceArgs,
	input: async (
		ctx: QueryCtx,
		{ workspaceId }: ObjectType<typeof workspaceArgs>,
		{ allow }: WorkspaceOptions,
	) => {
		const authed = await authedQueryCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId, allow);
		return { ctx: { ...authed, ...access }, args: {} };
	},
};

const forWorkspaceMutation = {
	args: workspaceArgs,
	input: async (
		ctx: MutationCtx,
		{ workspaceId }: ObjectType<typeof workspaceArgs>,
		{ allow }: WorkspaceOptions,
	) => {
		const authed = await authedMutationCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId, allow);
		return { ctx: { ...authed, ...access }, args: {} };
	},
};

/**
 * An `authedQuery` for members of the workspace `workspaceId`, which every call
 * names. Adds `ctx.workspace` and `ctx.member`.
 */
export const workspaceQuery = zCustomQuery(query, forWorkspaceQuery);

/**
 * An `authedMutation` with the same checks and additions as `workspaceQuery`. A tool of
 * the AI adds its `toolCall`: then the change can be undone, and names the model.
 */
export const workspaceMutation = zCustomMutation(mutation, {
	args: { ...workspaceArgs, toolCall: v.optional(v.object(toolCallArgs)) },
	input: async (
		ctx: MutationCtx,
		{ workspaceId, toolCall },
		{ allow }: WorkspaceOptions,
	) => {
		const authed = await authedQueryCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId, allow);
		const call =
			toolCall && (await requireToolCall(authed, access.workspace, toolCall));
		return {
			ctx: { ...(await authedMutationCtx(ctx, call)), ...access },
			args: {},
		};
	},
});

/**
 * An action with the same checks as `workspaceQuery`, for work that talks to other
 * servers. Adds `ctx.user` and `ctx.workspace`. It reads and saves through the two below,
 * which run as the same person.
 */
export const workspaceAction = zCustomAction(action, {
	args: workspaceArgs,
	input: async (
		ctx: ActionCtx,
		{ workspaceId },
		{ allow }: WorkspaceOptions,
	) => {
		const access: WorkspaceAccess = await ctx.runQuery(
			internal.workspaces.access,
			{ workspaceId },
		);
		if (allow && !can(access.workspace.role, allow)) fail("not_allowed");
		return { ctx: { ...ctx, ...access }, args: {} };
	},
});

/** A `workspaceQuery` that only actions can call, for what the browser must never get. */
export const internalWorkspaceQuery = zCustomQuery(
	rawInternalQuery,
	forWorkspaceQuery,
);

/** A `workspaceMutation` that only actions can call, for what they have checked before. */
export const internalWorkspaceMutation = zCustomMutation(
	rawInternalMutation,
	forWorkspaceMutation,
);

const recipeArgs = { ...workspaceArgs, recipeId: v.id("recipes") };

/** A `workspaceQuery` about one recipe, `recipeId`, which is in `ctx.recipe`. */
export const recipeQuery = zCustomQuery(query, {
	// From the address, so it can be any text.
	args: { ...workspaceArgs, recipeId: v.string() },
	input: async (ctx, { workspaceId, recipeId }) => {
		const authed = await authedQueryCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId);
		const recipe = await requireRecipe(authed, access.workspace, recipeId);
		return { ctx: { ...authed, ...access, recipe }, args: {} };
	},
});

/** A `workspaceMutation` about one recipe, `recipeId`, which is in `ctx.recipe`. */
export const recipeMutation = zCustomMutation(mutation, {
	args: { ...recipeArgs, toolCall: v.optional(v.object(toolCallArgs)) },
	input: async (ctx, { workspaceId, recipeId, toolCall }) => {
		const authed = await authedQueryCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId);
		const recipe = await requireRecipe(authed, access.workspace, recipeId);
		const call =
			toolCall && (await requireToolCall(authed, access.workspace, toolCall));
		return {
			ctx: { ...(await authedMutationCtx(ctx, call)), ...access, recipe },
			args: {},
		};
	},
});

const scopeArgs = { workspaceId: v.optional(v.id("workspaces")) };

/** Members may see a workspace, and only admins what belongs to the whole instance. */
async function requireScope(
	ctx: AuthedQueryCtx | AuthedMutationCtx,
	workspaceId: Id<"workspaces"> | undefined,
) {
	if (workspaceId) await requireWorkspace(ctx, workspaceId);
	else requireAdmin(ctx);
	return { workspaceId };
}

/**
 * For records that belong to a workspace, or without one to the whole instance.
 * `ctx.workspaceId` says which of the two was asked for.
 */
export const scopeQuery = zCustomQuery(query, {
	args: scopeArgs,
	input: async (ctx, { workspaceId }) => {
		const authed = await authedQueryCtx(ctx);
		const scope = await requireScope(authed, workspaceId);
		return { ctx: { ...authed, ...scope }, args: {} };
	},
});

/** The same as `scopeQuery`, for changes. */
export const scopeMutation = zCustomMutation(mutation, {
	args: scopeArgs,
	input: async (ctx, { workspaceId }) => {
		const authed = await authedMutationCtx(ctx);
		const scope = await requireScope(authed, workspaceId);
		return { ctx: { ...authed, ...scope }, args: {} };
	},
});
