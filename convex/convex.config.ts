import betterAuth from "@convex-dev/better-auth/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

// Read these with `env` from ./_generated/server. All are optional because the
// functions are deployed once before `npm run dev` or `npm run deploy` sets them.
const app = defineApp({
	env: {
		/** Where the app runs. */
		SITE_URL: v.optional(v.string()),
		/** Signs sessions. */
		BETTER_AUTH_SECRET: v.optional(v.string()),
		/** Other addresses of the app, separated by commas. */
		TRUSTED_ORIGINS: v.optional(v.string()),
	},
});
app.use(betterAuth);

export default app;
