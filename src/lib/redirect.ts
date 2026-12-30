import { z } from "zod";
import { localizeHref } from "#/paraglide/runtime";

/** Where to go after signing in. Only paths inside the app, so a link cannot send people elsewhere. */
export const redirectSearchSchema = z.object({
	redirect: z
		.string()
		.regex(/^\/(?![/\\])[^\\\s]*$/)
		.optional()
		.catch(undefined),
});

// Both load the page anew. The server then hands over the right token, and
// nothing of the previous user stays in memory.
export function openAfterSignIn(path = "/") {
	window.location.assign(localizeHref(path));
}

export function openLogin() {
	window.location.assign(localizeHref("/login"));
}
