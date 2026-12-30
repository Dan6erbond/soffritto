import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import {
	invitePreviewSchema,
	listedInviteSchema,
	workspaceInviteSchema,
} from "#/lib/schemas/invite";
import { workspaceSchema } from "#/lib/schemas/workspace";
import {
	authedMutation,
	authedQuery,
	unauthenticatedQuery,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";
import {
	acceptInvite,
	createInvite,
	getJoinedSlug,
	listInvites,
	previewInvite,
	requireInvite,
	revokeInvite,
} from "./lib/invites";

const tokenArgs = workspaceInviteSchema.pick({ token: true });

export const preview = unauthenticatedQuery({
	args: tokenArgs,
	returns: invitePreviewSchema.nullable(),
	handler: (ctx, { token }) => previewInvite(ctx, token),
});

export const joinedSlug = authedQuery({
	args: tokenArgs,
	returns: workspaceSchema.shape.slug.nullable(),
	handler: (ctx, { token }) => getJoinedSlug(ctx, token),
});

export const accept = authedMutation({
	args: tokenArgs,
	returns: workspaceSchema.shape.slug,
	handler: (ctx, { token }) => acceptInvite(ctx, token),
});

export const list = workspaceQuery({
	allow: "invites.manage",
	args: {},
	returns: z.array(listedInviteSchema),
	handler: (ctx) => listInvites(ctx, ctx.workspace),
});

export const create = workspaceMutation({
	allow: "invites.manage",
	args: {},
	returns: workspaceInviteSchema.shape.token,
	handler: (ctx) => createInvite(ctx, ctx.workspace),
});

export const revoke = workspaceMutation({
	allow: "invites.manage",
	args: { inviteId: idField("workspaceInvites") },
	returns: z.null(),
	handler: async (ctx, { inviteId }) => {
		const invite = await requireInvite(ctx, ctx.workspace, inviteId);
		await revokeInvite(ctx, invite);
		return null;
	},
});
