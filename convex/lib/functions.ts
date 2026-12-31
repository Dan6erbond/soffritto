import { v } from "convex/values";
import { customCtx, NoOp } from "convex-helpers/server/customFunctions";
import {
	zCustomAction,
	zCustomMutation,
	zCustomQuery,
} from "convex-helpers/server/zod4";
import { isAdmin, type Permission } from "#/lib/permissions";
import {
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
	internalAction as rawInternalAction,
	internalMutation as rawInternalMutation,
} from "../_generated/server";
import { archiver, withAudit } from "./audit";
import type { AuthedMutationCtx, AuthedQueryCtx } from "./context";
import { fail } from "./errors";
import { requireRecipe } from "./recipes";
import { triggers } from "./triggers";
import { getCurrentUser } from "./users";
import { requireWorkspace } from "./workspaces";

async function authedQueryCtx(ctx: QueryCtx): Promise<AuthedQueryCtx> {
	const user = (await getCurrentUser(ctx)) ?? fail("not_signed_in");
	return { ...ctx, user };
}

async function authedMutationCtx(ctx: MutationCtx): Promise<AuthedMutationCtx> {
	const { user } = await authedQueryCtx(ctx);
	// The audit fields first, so that what a trigger writes doesn't count as a change.
	const { db } = triggers.wrapDB(ctx);
	return {
		...ctx,
		...archiver(db, user.id),
		user,
		db: withAudit(db, user.id),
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
	customCtx(authedMutationCtx),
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

/** An action that only we can run, for work that talks to other servers. */
export const internalAction = zCustomAction(rawInternalAction, NoOp);

/**
 * An `internalMutation` for a job that takes longer than one function. Every call says
 * who started the job, and what it saves counts as theirs.
 */
export const jobMutation = zCustomMutation(rawInternalMutation, {
	args: { startedBy: v.string() },
	input: async (ctx, { startedBy }) => ({
		ctx: { ...ctx, db: withAudit(triggers.wrapDB(ctx).db, startedBy) },
		args: {},
	}),
});

const workspaceArgs = { workspaceId: v.id("workspaces") };
type WorkspaceOptions = {
	/** What the member's role must permit. Left out, every member may call it. */
	allow?: Permission;
};

/**
 * An `authedQuery` for members of the workspace `workspaceId`, which every call
 * names. Adds `ctx.workspace` and `ctx.member`.
 */
export const workspaceQuery = zCustomQuery(query, {
	args: workspaceArgs,
	input: async (ctx, { workspaceId }, { allow }: WorkspaceOptions) => {
		const authed = await authedQueryCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId, allow);
		return { ctx: { ...authed, ...access }, args: {} };
	},
});

/** An `authedMutation` with the same checks and additions as `workspaceQuery`. */
export const workspaceMutation = zCustomMutation(mutation, {
	args: workspaceArgs,
	input: async (ctx, { workspaceId }, { allow }: WorkspaceOptions) => {
		const authed = await authedMutationCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId, allow);
		return { ctx: { ...authed, ...access }, args: {} };
	},
});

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
	args: recipeArgs,
	input: async (ctx, { workspaceId, recipeId }) => {
		const authed = await authedMutationCtx(ctx);
		const access = await requireWorkspace(authed, workspaceId);
		const recipe = await requireRecipe(authed, access.workspace, recipeId);
		return { ctx: { ...authed, ...access, recipe }, args: {} };
	},
});
