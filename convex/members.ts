import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import {
	listedMemberSchema,
	workspaceMemberSchema,
} from "#/lib/schemas/workspace";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import {
	listMembers,
	removeMember,
	requireMember,
	setMemberRole,
} from "./lib/members";

const memberId = idField("workspaceMembers");

export const list = workspaceQuery({
	args: {},
	returns: z.array(listedMemberSchema),
	handler: (ctx) => listMembers(ctx, ctx.workspace),
});

export const setRole = workspaceMutation({
	allow: "members.manage",
	args: workspaceMemberSchema.pick({ role: true }).extend({ memberId }),
	returns: z.null(),
	handler: async (ctx, { memberId, role }) => {
		const member = await requireMember(ctx, ctx.workspace, memberId);
		await setMemberRole(ctx, member, role);
		return null;
	},
});

export const remove = workspaceMutation({
	allow: "members.manage",
	args: { memberId },
	returns: z.null(),
	handler: async (ctx, { memberId }) => {
		const member = await requireMember(ctx, ctx.workspace, memberId);
		await removeMember(ctx, member);
		return null;
	},
});

export const leave = workspaceMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await removeMember(ctx, ctx.member);
		return null;
	},
});
