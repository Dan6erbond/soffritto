import type { PublicUser } from "#/lib/schemas/user";
import type { QueryCtx } from "../_generated/server";
import { authComponent } from "./auth";

/** The signed-in user, or null. The only place that reads Better Auth's user records. */
export async function getCurrentUser(
	ctx: QueryCtx,
): Promise<PublicUser | null> {
	const user = await authComponent.safeGetAuthUser(ctx);
	if (!user) return null;
	return {
		id: user._id,
		username: user.displayUsername ?? user.username ?? user.name,
	};
}
