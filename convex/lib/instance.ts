import { components } from "../_generated/api";
import type { MutationCtx, QueryCtx } from "../_generated/server";

async function firstUsers(ctx: Pick<QueryCtx, "runQuery">, count: number) {
	const { page } = await ctx.runQuery(components.betterAuth.adapter.findMany, {
		model: "user",
		paginationOpts: { numItems: count, cursor: null },
	});
	return page;
}

/** An instance is set up as soon as it has a user. */
export async function isSetUp(ctx: Pick<QueryCtx, "runQuery">) {
	return (await firstUsers(ctx, 1)).length > 0;
}

/**
 * Runs in the transaction that creates a user. If two people sign up at the same
 * moment, Convex runs one of them again, and that one finds the other.
 */
export async function makeFirstUserAdmin(
	ctx: Pick<MutationCtx, "runQuery" | "runMutation">,
	{ _id }: { _id: string },
) {
	if ((await firstUsers(ctx, 2)).length > 1) return;
	await ctx.runMutation(components.betterAuth.adapter.updateOne, {
		input: {
			model: "user",
			where: [{ field: "_id", value: _id }],
			update: { role: "admin" },
		},
	});
}
