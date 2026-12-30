import type { ListedMember, WorkspaceRole } from "#/lib/schemas/workspace";
import type { Doc, Id } from "../_generated/dataModel";
import type { AuthedQueryCtx, Reader, Writer } from "./context";
import { getUser } from "./users";

export function getMember(
	ctx: Reader,
	workspaceId: Id<"workspaces">,
	userId: string,
) {
	return ctx.db
		.query("workspaceMembers")
		.withIndex("by_workspaceId_and_userId", (q) =>
			q.eq("workspaceId", workspaceId).eq("userId", userId),
		)
		.unique();
}

/** Every workspace that a user belongs to, as their memberships. */
export function listMemberships(ctx: Reader, userId: string) {
	return ctx.db
		.query("workspaceMembers")
		.withIndex("by_userId", (q) => q.eq("userId", userId))
		.take(100);
}

/** In the order in which they joined. */
export async function listMembers(
	ctx: AuthedQueryCtx,
	workspace: Doc<"workspaces">,
): Promise<ListedMember[]> {
	const members = await ctx.db
		.query("workspaceMembers")
		.withIndex("by_workspaceId_and_userId", (q) =>
			q.eq("workspaceId", workspace._id),
		)
		.take(100);
	const listed = await Promise.all(
		members.map(async ({ _id, _creationTime, role, userId }) => {
			const { username } = await getUser(ctx, userId);
			return { _id, role, username, joinedAt: _creationTime };
		}),
	);
	return listed.sort((a, b) => a.joinedAt - b.joinedAt);
}

export async function addMember(
	ctx: Writer,
	workspaceId: Id<"workspaces">,
	userId: string,
	role: WorkspaceRole,
) {
	await ctx.db.insert("workspaceMembers", { workspaceId, userId, role });
}
