import type { z } from "zod";
import { can, type Permission } from "#/lib/permissions";
import { importTagsOf } from "#/lib/recipes/import-tags";
import type {
	MemberWorkspace,
	newWorkspaceSchema,
	updateCategoryOrderSchema,
	updateImportTagsSchema,
	updateMeasureRegionSchema,
	updateWorkspaceSchema,
} from "#/lib/schemas/workspace";
import { workspaceSlugs } from "#/lib/slugs";
import { measureRegionOf } from "#/lib/units";
import type { Doc, Id } from "../_generated/dataModel";
import type {
	AuthedMutationCtx,
	AuthedQueryCtx,
	Reader,
	Writer,
} from "./context";
import { fail } from "./errors";
import { addMember, getMember, listMemberships } from "./members";
import { listOnboardingSteps } from "./onboarding";

/** For the id in a record of ours, so a missing workspace is an error. */
export async function getWorkspace(ctx: Reader, id: Id<"workspaces">) {
	return (await ctx.db.get(id)) ?? fail("workspace_not_found");
}

function getWorkspaceBySlug(ctx: Reader, slug: string) {
	return ctx.db
		.query("workspaces")
		.withIndex("by_slug", (q) => q.eq("slug", slug))
		.unique();
}

/** The workspace as one of its members sees it. */
export function asSeenBy(
	member: Doc<"workspaceMembers">,
	workspace: Doc<"workspaces">,
): MemberWorkspace {
	const { _id, name, slug, categoryOrder, completedOnboardingAt } = workspace;
	return {
		_id,
		name,
		slug,
		categoryOrder,
		completedOnboardingAt,
		aiFeatures: workspace.aiFeatures,
		measureRegion: measureRegionOf(workspace),
		importTags: importTagsOf(workspace),
		role: member.role,
		chatModel: member.chatModel,
	};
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
	if (!member) fail("workspace_not_found");
	if (allow && !can(member.role, allow)) fail("not_allowed");
	return { workspace: await getWorkspace(ctx, workspaceId), member };
}

/** Null for an unknown address and for a workspace of other people. */
export async function getMyWorkspace(ctx: AuthedQueryCtx, slug: string) {
	const workspace = await getWorkspaceBySlug(ctx, slug);
	const member =
		workspace && (await getMember(ctx, workspace._id, ctx.user.id));
	return member && asSeenBy(member, workspace);
}

export async function listMyWorkspaces(ctx: AuthedQueryCtx) {
	const members = await listMemberships(ctx, ctx.user.id);
	return Promise.all(
		members.map(async (member) =>
			asSeenBy(member, await getWorkspace(ctx, member.workspaceId)),
		),
	);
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
	values: z.output<typeof newWorkspaceSchema>,
) {
	const slug = await findFreeSlug(ctx, values.name);
	const steps = await listOnboardingSteps(ctx);
	const workspaceId = await ctx.db.insert("workspaces", {
		...values,
		slug,
		// Without steps it's done. Otherwise it would start as soon as there is one.
		completedOnboardingAt: steps.length === 0 ? Date.now() : undefined,
	});
	await addMember(ctx, workspaceId, ctx.user.id, "owner");
	return slug;
}

export async function updateWorkspace(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	changes:
		| z.output<typeof updateWorkspaceSchema>
		| z.output<typeof updateCategoryOrderSchema>
		| Pick<Doc<"workspaces">, "aiFeatures">
		| z.output<typeof updateImportTagsSchema>
		| z.output<typeof updateMeasureRegionSchema>,
) {
	await ctx.db.patch("workspaces", workspace._id, changes);
}

export async function completeOnboarding(
	ctx: Writer,
	{ _id, completedOnboardingAt }: Doc<"workspaces">,
) {
	if (completedOnboardingAt !== undefined) return;
	await ctx.db.patch("workspaces", _id, { completedOnboardingAt: Date.now() });
}
