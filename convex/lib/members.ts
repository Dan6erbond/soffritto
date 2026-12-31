import { isLastOwner } from "#/lib/members";
import type { ModelChoice } from "#/lib/schemas/ai-provider";
import type { ListedMember, WorkspaceRole } from "#/lib/schemas/workspace";
import type { Doc, Id } from "../_generated/dataModel";
import type { AuthedQueryCtx, Reader, Writer } from "./context";
import { fail } from "./errors";
import { getUser } from "./users";

function membersOf(ctx: Reader, workspaceId: Id<"workspaces">) {
	return ctx.db
		.query("workspaceMembers")
		.withIndex("by_workspaceId_and_userId", (q) =>
			q.eq("workspaceId", workspaceId),
		)
		.take(100);
}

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
	const members = await membersOf(ctx, workspace._id);
	const listed = await Promise.all(
		members.map(async ({ _id, _creationTime, role, userId }) => {
			const { username } = await getUser(ctx, userId);
			return { _id, userId, role, username, joinedAt: _creationTime };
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

/** Fails the same way for an unknown member and for one of another workspace. */
export async function requireMember(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	memberId: Id<"workspaceMembers">,
) {
	const member = await ctx.db.get(memberId);
	if (member?.workspaceId !== workspace._id) fail("member_not_found");
	return member;
}

async function requireOtherOwner(ctx: Reader, member: Doc<"workspaceMembers">) {
	const members = await membersOf(ctx, member.workspaceId);
	if (isLastOwner(members, member)) fail("last_owner");
}

export async function setMemberRole(
	ctx: Writer,
	member: Doc<"workspaceMembers">,
	role: WorkspaceRole,
) {
	if (role !== "owner") await requireOtherOwner(ctx, member);
	await ctx.db.patch("workspaceMembers", member._id, { role });
}

export const setChatModel = (
	ctx: Writer,
	member: Doc<"workspaceMembers">,
	chatModel: ModelChoice,
) => ctx.db.patch("workspaceMembers", member._id, { chatModel });

/** What they added stays, and keeps showing their name. */
export async function removeMember(
	ctx: Writer,
	member: Doc<"workspaceMembers">,
) {
	await requireOtherOwner(ctx, member);
	await ctx.db.delete(member._id);
}
