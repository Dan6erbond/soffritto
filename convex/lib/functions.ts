import { ConvexError } from "convex/values";
import { customCtx } from "convex-helpers/server/customFunctions";
import { zCustomMutation, zCustomQuery } from "convex-helpers/server/zod4";
import type { ErrorCode } from "#/lib/errors";
import type { PublicUser } from "#/lib/schemas/user";
import { mutation, type QueryCtx, query } from "../_generated/server";
import { getCurrentUser } from "./users";

export function fail(code: ErrorCode): never {
	throw new ConvexError({ code });
}

const signedIn = customCtx(
	async (ctx: QueryCtx): Promise<{ user: PublicUser }> => ({
		user: (await getCurrentUser(ctx)) ?? fail("not_signed_in"),
	}),
);

/** A query that refuses to run without a signed-in user, who is in `ctx.user`. */
export const authedQuery = zCustomQuery(query, signedIn);

/** A mutation that refuses to run without a signed-in user, who is in `ctx.user`. */
export const authedMutation = zCustomMutation(mutation, signedIn);
