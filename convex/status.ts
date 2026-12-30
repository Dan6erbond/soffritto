import { query } from "./_generated/server";

/** Public on purpose: shows that the app can reach Convex. */
export const get = query({
	args: {},
	handler: async () => ({ ok: true }),
});
