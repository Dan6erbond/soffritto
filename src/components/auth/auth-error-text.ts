import { m } from "#/paraglide/messages";

const texts: Record<string, () => string> = {
	INVALID_USERNAME_OR_PASSWORD: m.auth_error_wrong_credentials,
	BANNED_USER: m.auth_error_suspended,
	USERNAME_IS_ALREADY_TAKEN: m.auth_error_username_taken,
	USER_ALREADY_EXISTS: m.auth_error_email_taken,
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: m.auth_error_email_taken,
};

/** Turns an error code from Better Auth into text. */
export function authErrorText(code: string | undefined) {
	return ((code && texts[code]) || m.error_unexpected)();
}
