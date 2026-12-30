import { ConvexError } from "convex/values";
import { customCtx } from "convex-helpers/server/customFunctions";
import { zCustomMutation, zCustomQuery } from "convex-helpers/server/zod4";
import type { ErrorCode } from "#/lib/errors";
import type { PublicUser } from "#/lib/schemas/user";
import {
	type MutationCtx,
	mutation,
	type QueryCtx,
	query,
} from "../_generated/server";
import { withAudit } from "./audit";
import { getCurrentUser } from "./users";

export function fail(code: ErrorCode): never {
	throw new ConvexError({ code });
}

async function requireUser(ctx: QueryCtx): Promise<PublicUser> {
	return (await getCurrentUser(ctx)) ?? fail("not_signed_in");
}

/** A query that refuses to run without a signed-in user, who is in `ctx.user`. */
export const authedQuery = zCustomQuery(
	query,
	customCtx(async (ctx: QueryCtx) => ({ user: await requireUser(ctx) })),
);

/**
 * A mutation that refuses to run without a signed-in user, who is in `ctx.user`.
 * Its `ctx.db` fills in the audit fields.
 */
export const authedMutation = zCustomMutation(
	mutation,
	customCtx(async (ctx: MutationCtx) => {
		const user = await requireUser(ctx);
		return { user, db: withAudit(ctx.db, user.id) };
	}),
);
