import type { z } from "zod";
import { can, type Permission } from "#/lib/permissions";
import type {
	createWorkspaceSchema,
	MemberWorkspace,
	updateWorkspaceSchema,
	WorkspaceRole,
} from "#/lib/schemas/workspace";
import { workspaceSlugs } from "#/lib/slugs";
import type { Doc, Id } from "../_generated/dataModel";
import type { AuthedMutationCtx, AuthedQueryCtx } from "./context";
import { fail } from "./errors";

type Reader = Pick<AuthedQueryCtx, "db">;
type Writer = Pick<AuthedMutationCtx, "db">;

function getWorkspaceBySlug(ctx: Reader, slug: string) {
	return ctx.db
		.query("workspaces")
		.withIndex("by_slug", (q) => q.eq("slug", slug))
		.unique();
}

function getMember(ctx: Reader, workspaceId: Id<"workspaces">, userId: string) {
	return ctx.db
		.query("workspaceMembers")
		.withIndex("by_workspaceId_and_userId", (q) =>
			q.eq("workspaceId", workspaceId).eq("userId", userId),
		)
		.unique();
}

function asSeenBy(
	member: Doc<"workspaceMembers">,
	{ _id, name, slug }: Doc<"workspaces">,
): MemberWorkspace {
	return { _id, name, slug, role: member.role };
}

/**
 * The workspace and the membership of the signed-in user. Fails the same way for a
 * workspace that doesn't exist and for one of other people.
 */
export async function requireWorkspace(
	ctx: AuthedQueryCtx,
	workspaceId: Id<"workspaces">,
	allow?: Permission,
) {
	const member = await getMember(ctx, workspaceId, ctx.user.id);
	const workspace = member && (await ctx.db.get(workspaceId));
	if (!workspace) fail("workspace_not_found");
	if (allow && !can(member.role, allow)) fail("not_allowed");
	return { workspace, member };
}

/** Null for an unknown address and for a workspace of other people. */
export async function getMyWorkspace(ctx: AuthedQueryCtx, slug: string) {
	const workspace = await getWorkspaceBySlug(ctx, slug);
	const member =
		workspace && (await getMember(ctx, workspace._id, ctx.user.id));
	return member && asSeenBy(member, workspace);
}

export async function listMyWorkspaces(ctx: AuthedQueryCtx) {
	const members = await ctx.db
		.query("workspaceMembers")
		.withIndex("by_userId", (q) => q.eq("userId", ctx.user.id))
		.take(100);
	return Promise.all(
		members.map(async (member) =>
			asSeenBy(
				member,
				(await ctx.db.get(member.workspaceId)) ?? fail("workspace_not_found"),
			),
		),
	);
}

export async function addMember(
	ctx: Writer,
	workspaceId: Id<"workspaces">,
	userId: string,
	role: WorkspaceRole,
) {
	await ctx.db.insert("workspaceMembers", { workspaceId, userId, role });
}

async function findFreeSlug(ctx: Reader, name: string) {
	for (const slug of workspaceSlugs(name)) {
		if (!(await getWorkspaceBySlug(ctx, slug))) return slug;
	}
	throw new Error("workspaceSlugs never ends");
}

/** Makes the signed-in user its owner. Returns the slug. */
export async function createWorkspace(
	ctx: AuthedMutationCtx,
	{ name }: z.output<typeof createWorkspaceSchema>,
) {
	const slug = await findFreeSlug(ctx, name);
	const workspaceId = await ctx.db.insert("workspaces", { name, slug });
	await addMember(ctx, workspaceId, ctx.user.id, "owner");
	return slug;
}

export async function updateWorkspace(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	changes: z.output<typeof updateWorkspaceSchema>,
) {
	await ctx.db.patch("workspaces", workspace._id, changes);
}
