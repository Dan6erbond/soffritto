import { z } from "zod";

/** Where to go after signing in. Only paths inside the app, so a link cannot send people elsewhere. */
export const redirectSearchSchema = z.object({
	redirect: z
		.string()
		.regex(/^\/(?![/\\])[^\\\s]*$/)
		.optional()
		.catch(undefined),
});

// All load the page anew. The server then hands over the right token, and
// nothing of the previous user stays in memory.
export function openAfterSignIn(path = "/") {
	window.location.assign(path);
}

export function openLogin() {
	window.location.assign("/login");
}

/** The start page finds a workspace that the person still has. */
export function openHome() {
	window.location.assign("/");
}
