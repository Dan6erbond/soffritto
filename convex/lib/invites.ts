import type { z } from "zod";
import { generateId } from "#/lib/id";
import { inviteExpiry, inviteState } from "#/lib/invites";
import type { invitePreviewSchema, ListedInvite } from "#/lib/schemas/invite";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type {
	AuthedMutationCtx,
	AuthedQueryCtx,
	Reader,
	Writer,
} from "./context";
import { fail } from "./errors";
import { addMember, getMember } from "./members";
import { getUser } from "./users";
import { getWorkspace } from "./workspaces";

function getInviteByToken(ctx: Reader, token: string) {
	return ctx.db
		.query("workspaceInvites")
		.withIndex("by_token", (q) => q.eq("token", token))
		.unique();
}

function requireOpen(invite: Doc<"workspaceInvites">) {
	const state = inviteState(invite);
	if (state !== "open") fail(`invite_${state}`);
}

/** For the page behind the link. Null for an unknown link. */
export async function previewInvite(
	ctx: QueryCtx,
	token: string,
): Promise<z.infer<typeof invitePreviewSchema> | null> {
	const invite = await getInviteByToken(ctx, token);
	if (!invite) return null;
	const { expiresAt, acceptedAt, revokedAt } = invite;
	const { name } = await getWorkspace(ctx, invite.workspaceId);
	const { username } = await getUser(ctx, invite.createdBy);
	return {
		expiresAt,
		acceptedAt,
		revokedAt,
		workspaceName: name,
		invitedBy: username,
	};
}

/** The address of the workspace, if the signed-in user already belongs to it. */
export async function getJoinedSlug(ctx: AuthedQueryCtx, token: string) {
	const invite = await getInviteByToken(ctx, token);
	const member =
		invite && (await getMember(ctx, invite.workspaceId, ctx.user.id));
	return member && (await getWorkspace(ctx, member.workspaceId)).slug;
}

/** The newest first, with expired ones: a query doesn't run again as time goes by. */
export async function listInvites(
	ctx: AuthedQueryCtx,
	workspace: Doc<"workspaces">,
): Promise<ListedInvite[]> {
	const invites = await ctx.db
		.query("workspaceInvites")
		.withIndex("by_workspaceId_and_acceptedAt_and_revokedAt", (q) =>
			q
				.eq("workspaceId", workspace._id)
				.eq("acceptedAt", undefined)
				.eq("revokedAt", undefined),
		)
		.order("desc")
		.take(100);
	return Promise.all(
		invites.map(async ({ _id, token, expiresAt, createdBy }) => ({
			_id,
			token,
			expiresAt,
			invitedBy: (await getUser(ctx, createdBy)).username,
		})),
	);
}

/** Returns the token for the link. */
export async function createInvite(ctx: Writer, workspace: Doc<"workspaces">) {
	const token = generateId({ length: 32 });
	await ctx.db.insert("workspaceInvites", {
		workspaceId: workspace._id,
		token,
		expiresAt: inviteExpiry(),
	});
	return token;
}

/** Fails the same way for an unknown invite and for one of another workspace. */
export async function requireInvite(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	inviteId: Id<"workspaceInvites">,
) {
	const invite = await ctx.db.get(inviteId);
	if (invite?.workspaceId !== workspace._id) fail("invite_not_found");
	return invite;
}

export async function revokeInvite(
	ctx: Writer,
	invite: Doc<"workspaceInvites">,
) {
	requireOpen(invite);
	await ctx.db.patch("workspaceInvites", invite._id, { revokedAt: Date.now() });
}

/**
 * Makes the signed-in user a member and uses the invite up. Someone who already is
 * one leaves it unused. Returns the slug of the workspace.
 */
export async function acceptInvite(ctx: AuthedMutationCtx, token: string) {
	const invite =
		(await getInviteByToken(ctx, token)) ?? fail("invite_not_found");
	const { _id, workspaceId } = invite;
	if (!(await getMember(ctx, workspaceId, ctx.user.id))) {
		requireOpen(invite);
		await addMember(ctx, workspaceId, ctx.user.id, "member");
		await ctx.db.patch("workspaceInvites", _id, {
			acceptedBy: ctx.user.id,
			acceptedAt: Date.now(),
		});
	}
	return (await getWorkspace(ctx, workspaceId)).slug;
}
