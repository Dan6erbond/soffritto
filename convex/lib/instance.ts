import type { InstanceRole } from "#/lib/schemas/user";
import { components } from "../_generated/api";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { AuthedMutationCtx, AuthedQueryCtx } from "./context";
import { fail } from "./errors";

const { adapter, users } = components.betterAuth;

type Reader = Pick<QueryCtx, "runQuery">;
type Writer = Pick<MutationCtx, "runQuery" | "runMutation">;

async function firstUsers(ctx: Reader, count: number) {
	const { page } = await ctx.runQuery(adapter.findMany, {
		model: "user",
		paginationOpts: { numItems: count, cursor: null },
	});
	return page;
}

/** An instance is set up as soon as it has a user. */
export async function isSetUp(ctx: Reader) {
	return (await firstUsers(ctx, 1)).length > 0;
}

/** Fails if there is no such user. */
async function updateUser(
	ctx: Writer,
	userId: string,
	update: {
		role?: InstanceRole;
		banned?: boolean;
		banReason?: string | null;
	},
) {
	const updated = await ctx.runMutation(adapter.updateOne, {
		input: {
			model: "user",
			where: [{ field: "_id", value: userId }],
			update: { ...update, updatedAt: Date.now() },
		},
	});
	if (!updated) fail("user_not_found");
}

/**
 * Runs in the transaction that creates a user. If two people sign up at the same
 * moment, Convex runs one of them again, and that one finds the other.
 */
export async function makeFirstUserAdmin(
	ctx: Writer,
	{ _id }: { _id: string },
) {
	if ((await firstUsers(ctx, 2)).length > 1) return;
	await updateUser(ctx, _id, { role: "admin" });
}

/** Whether the admin who asks is the only one. Suspended admins don't count. */
export async function isLastAdmin(ctx: Reader & Pick<AuthedQueryCtx, "user">) {
	return !(await ctx.runQuery(users.hasOtherAdmin, { userId: ctx.user.id }));
}

/** Whoever changes someone else is an admin and stays one, so only they can be the last. */
export async function setRole(
	ctx: AuthedMutationCtx,
	userId: string,
	role: InstanceRole,
) {
	if (role !== "admin" && userId === ctx.user.id && (await isLastAdmin(ctx))) {
		fail("last_admin");
	}
	await updateUser(ctx, userId, { role });
}

async function signOutEverywhere(ctx: Writer, userId: string) {
	let cursor: string | null = null;
	let isDone = false;
	while (!isDone) {
		const result: { isDone: boolean; continueCursor: string } =
			await ctx.runMutation(adapter.deleteMany, {
				input: {
					model: "session",
					where: [{ field: "userId", value: userId }],
				},
				paginationOpts: { numItems: 100, cursor },
			});
		({ isDone, continueCursor: cursor } = result);
	}
}

/** Better Auth refuses to sign someone in who is banned. */
export async function suspend(
	ctx: AuthedMutationCtx,
	userId: string,
	reason: string,
) {
	if (userId === ctx.user.id) fail("suspend_self");
	await updateUser(ctx, userId, { banned: true, banReason: reason || null });
	await signOutEverywhere(ctx, userId);
}

export async function restore(ctx: Writer, userId: string) {
	await updateUser(ctx, userId, { banned: false, banReason: null });
}
