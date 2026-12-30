import { z } from "zod";
import { validationKey } from "./common/validation";

/** What other people may see about a user. */
export const publicUserSchema = z.object({
	id: z.string(),
	username: z.string(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

/** The role on the whole instance. Roles in a workspace are separate. */
export const instanceRoleSchema = z.enum(["admin", "user"]);
export type InstanceRole = z.infer<typeof instanceRoleSchema>;

/** What someone may see about themselves. */
export const currentUserSchema = publicUserSchema.extend({
	role: instanceRoleSchema,
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

/** Someone as the admins see them. */
export const listedUserSchema = currentUserSchema.omit({ id: true }).extend({
	_id: z.string(),
	email: z.string(),
	joinedAt: z.number(),
	isSuspended: z.boolean(),
	/** Why, in the words of an admin. */
	suspendedReason: z.string().optional(),
});
export type ListedUser = z.infer<typeof listedUserSchema>;

export const suspendSchema = z.object({
	reason: z.string().trim().max(200, validationKey("reason_length")),
});

export const signUpSchema = z.object({
	username: z
		.string()
		.trim()
		.min(3, validationKey("username_length"))
		.max(30, validationKey("username_length"))
		.regex(/^[a-zA-Z0-9_.]+$/, validationKey("username_characters")),
	email: z.email(validationKey("email_invalid")),
	password: z
		.string()
		.min(8, validationKey("password_length"))
		.max(128, validationKey("password_length")),
});

/** What Better Auth takes. It wants a name as well, which we don't ask for. */
export const signUpRequestSchema = signUpSchema.transform((account) => ({
	...account,
	name: account.username,
}));

export const signInSchema = z.object({
	username: z.string().trim().min(1, validationKey("required")),
	password: z.string().min(1, validationKey("required")),
});
