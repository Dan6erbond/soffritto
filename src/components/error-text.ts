import { type ErrorCode, errorCodeOf } from "#/lib/errors";
import { m } from "#/paraglide/messages";

const texts: Record<ErrorCode, () => string> = {
	not_signed_in: m.error_not_signed_in,
};

/** Turns an error from Convex into text. */
export function errorText(error: unknown) {
	const code = errorCodeOf(error);
	return (code ? texts[code] : m.error_unexpected)();
}
