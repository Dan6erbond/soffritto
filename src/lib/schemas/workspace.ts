import { z } from "zod";
import { aiDefaultsSchema } from "./ai-provider";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { updateSchemaOf } from "./common/update";
import { validationKey } from "./common/validation";
import { foodCategorySchema } from "./food";
import { currentUserSchema, publicUserSchema } from "./user";

export const workspaceSchema = auditableSchema.extend({
	name: z
		.string()
		.trim()
		.min(1, validationKey("required"))
		.max(60, validationKey("workspace_name_length")),
	/** The address, made from the first name. Stays when the name changes. */
	slug: z.string(),
	/** Missing until someone changes it. Read it with `orderFoodCategories`. */
	categoryOrder: z.array(foodCategorySchema).optional(),
	/** Missing until someone changes it. Read it with `defaultModel`. */
	aiDefaults: aiDefaultsSchema.optional(),
	/** Missing until its owner has been through the onboarding. */
	completedOnboardingAt: z.number().optional(),
});

export const workspaceRoleSchema = z.enum(["owner", "member"]);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const workspaceMemberSchema = auditableSchema.extend({
	workspaceId: idField("workspaces"),
	/** A user of Better Auth. */
	userId: z.string(),
	role: workspaceRoleSchema,
});

/** A member as the others see them. */
export const listedMemberSchema = workspaceMemberSchema
	.pick({ userId: true, role: true })
	.extend({
		_id: idField("workspaceMembers"),
		username: publicUserSchema.shape.username,
		joinedAt: z.number(),
	});
export type ListedMember = z.infer<typeof listedMemberSchema>;

export const createWorkspaceSchema = workspaceSchema.pick({ name: true });
export const updateWorkspaceSchema = updateSchemaOf(createWorkspaceSchema);
export const updateCategoryOrderSchema = updateSchemaOf(
	workspaceSchema.pick({ categoryOrder: true }),
);

/** A workspace as one of its members sees it. */
export const memberWorkspaceSchema = workspaceSchema
	.pick({
		name: true,
		slug: true,
		categoryOrder: true,
		aiDefaults: true,
		completedOnboardingAt: true,
	})
	.extend({
		_id: idField("workspaces"),
		/** The role of the person who asks. */
		role: workspaceRoleSchema,
	});
export type MemberWorkspace = z.infer<typeof memberWorkspaceSchema>;

/** Who calls an action, and for which workspace. */
export const workspaceAccessSchema = z.object({
	user: currentUserSchema,
	workspace: memberWorkspaceSchema,
});
export type WorkspaceAccess = z.infer<typeof workspaceAccessSchema>;
