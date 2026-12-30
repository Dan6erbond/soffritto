import {
	type CurrentUser,
	instanceRoleSchema,
	type PublicUser,
} from "#/lib/schemas/user";
import type { QueryCtx } from "../_generated/server";
import { authComponent } from "./auth";

type AuthUser = NonNullable<
	Awaited<ReturnType<typeof authComponent.safeGetAuthUser>>
>;

const publicUser = (user: AuthUser): PublicUser => ({
	id: user._id,
	username: user.displayUsername ?? user.username ?? user.name,
});

// The only place that reads Better Auth's user records.

/** The signed-in user, or null. */
export async function getCurrentUser(
	ctx: QueryCtx,
): Promise<CurrentUser | null> {
	const user = await authComponent.safeGetAuthUser(ctx);
	if (!user) return null;
	return {
		...publicUser(user),
		role: instanceRoleSchema.parse(user.role ?? "user"),
	};
}

/** The user whose id is in a record of ours, such as `createdBy`. */
export async function getUser(ctx: QueryCtx, id: string) {
	const user = await authComponent.getAnyUserById(ctx, id);
	if (!user) throw new Error(`There is no user ${id}`);
	return publicUser(user);
}
