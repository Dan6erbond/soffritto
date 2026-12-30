import { z } from "zod";

/**
 * Schema messages are keys, not text, because Convex uses the same schemas and
 * does not know the reader's language. The form fields translate them.
 */
export const validationKeys = [
	"username_length",
	"username_characters",
	"email_invalid",
	"password_length",
	"required",
] as const;
export type ValidationKey = (typeof validationKeys)[number];

const key = (value: ValidationKey) => value;

/** What other people may see about a user. */
export const publicUserSchema = z.object({
	id: z.string(),
	username: z.string(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

export const signUpSchema = z.object({
	username: z
		.string()
		.trim()
		.min(3, key("username_length"))
		.max(30, key("username_length"))
		.regex(/^[a-zA-Z0-9_.]+$/, key("username_characters")),
	email: z.email(key("email_invalid")),
	password: z
		.string()
		.min(8, key("password_length"))
		.max(128, key("password_length")),
});

/** What Better Auth takes. It wants a name as well, which we don't ask for. */
export const signUpRequestSchema = signUpSchema.transform((account) => ({
	...account,
	name: account.username,
}));

export const signInSchema = z.object({
	username: z.string().trim().min(1, key("required")),
	password: z.string().min(1, key("required")),
});
