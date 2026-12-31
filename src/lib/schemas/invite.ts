import { z } from "zod";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { publicUserSchema } from "./user";
import { workspaceSchema } from "./workspace";

/** Whether it can still be used follows from its times: see `inviteState`. */
export const workspaceInviteSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	/** The secret part of the link. */
	token: z.string(),
	expiresAt: z.number(),
	/** The user of Better Auth who joined with it. Set together with `acceptedAt`. */
	acceptedBy: z.string().optional(),
	acceptedAt: z.number().optional(),
	revokedAt: z.number().optional(),
});

/** What everyone with the link may see, also without an account. */
export const invitePreviewSchema = workspaceInviteSchema
	.pick({ expiresAt: true, acceptedAt: true, revokedAt: true })
	.extend({
		workspaceName: workspaceSchema.shape.name,
		invitedBy: publicUserSchema.shape.username,
	});

/** An invite that nobody has used or revoked, as the owners see it. */
export const listedInviteSchema = invitePreviewSchema
	.pick({ expiresAt: true, invitedBy: true })
	.extend({
		_id: idField("workspaceInvites"),
		token: workspaceInviteSchema.shape.token,
	});
export type ListedInvite = z.infer<typeof listedInviteSchema>;
