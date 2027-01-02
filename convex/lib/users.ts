import type { AuditFields } from "#/lib/schemas/common/auditable";
import type { Authors } from "#/lib/schemas/common/authors";
import {
	type CurrentUser,
	instanceRoleSchema,
	type ListedUser,
	type PublicUser,
} from "#/lib/schemas/user";
import type { QueryCtx } from "../_generated/server";
import { authComponent } from "./auth";

type AuthUser = NonNullable<
	Awaited<ReturnType<typeof authComponent.safeGetAuthUser>>
>;

const usernameOf = (user: AuthUser) =>
	user.displayUsername ?? user.username ?? user.name;

const roleOf = (user: AuthUser) =>
	instanceRoleSchema.parse(user.role ?? "user");

const publicUser = (user: AuthUser): PublicUser => ({
	id: user._id,
	username: usernameOf(user),
});

/** A user in the list for admins. */
export const listedUser = (user: AuthUser): ListedUser => ({
	_id: user._id,
	username: usernameOf(user),
	email: user.email,
	role: roleOf(user),
	joinedAt: user._creationTime,
	isSuspended: user.banned ?? false,
	suspendedReason: user.banReason || undefined,
});

// The functions below are the only ones that read who is signed in and who is who.

/** The signed-in user. Null for a suspended one, too. */
export async function getCurrentUser(
	ctx: QueryCtx,
): Promise<CurrentUser | null> {
	const user = await authComponent.safeGetAuthUser(ctx);
	if (!user || user.banned) return null;
	return { ...publicUser(user), role: roleOf(user) };
}

/** The user whose id is in a record of ours, such as `createdBy`. */
export async function getUser(ctx: QueryCtx, id: string) {
	const user = await authComponent.getAnyUserById(ctx, id);
	if (!user) throw new Error(`There is no user ${id}`);
	return publicUser(user);
}

/** A record with the people who created and last changed it, for its own page. */
export async function withAuthors<
	T extends AuditFields & { _creationTime: number },
>(ctx: QueryCtx, record: T): Promise<T & Authors> {
	const {
		createdBy,
		createdWith,
		_creationTime,
		updatedBy,
		updatedWith,
		updatedAt,
	} = record;
	return {
		...record,
		created: {
			by: await getUser(ctx, createdBy),
			at: _creationTime,
			...(createdWith?.chatId && { chatId: createdWith.chatId }),
		},
		updated: {
			by: await getUser(ctx, updatedBy),
			at: updatedAt,
			...(updatedWith?.chatId && { chatId: updatedWith.chatId }),
		},
	};
}
