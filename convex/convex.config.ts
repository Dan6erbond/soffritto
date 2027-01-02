import aggregate from "@convex-dev/aggregate/convex.config.js";
import migrations from "@convex-dev/migrations/convex.config.js";
import tableHistory from "@convex-dev/table-history/convex.config";
import workflow from "@convex-dev/workflow/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";
import betterAuth from "./betterAuth/convex.config";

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
		/** Encrypts the keys of AI providers: 32 random bytes as base64url. */
		AI_KEYS_SECRET: v.optional(v.string()),
		/** Set to "true", AI providers may run at http and private addresses, such as at home. */
		AI_ALLOW_PRIVATE_ADDRESSES: v.optional(v.string()),
		/** The folder with the files of Open Tandoor Data, if not the one on GitHub. */
		OPEN_TANDOOR_DATA_URL: v.optional(v.string()),
		/** Addresses in the local network that recipes may be imported from, separated by commas, such as "192.168.1.0/24". */
		IMPORT_LOCAL_ADDRESSES: v.optional(v.string()),
	},
});
app.use(betterAuth);
/** Every version of the records whose tables have a history. */
app.use(tableHistory, { name: "history" });
// Runs the steps of our jobs. See convex/lib/jobs.ts.
app.use(workflow);
// Counts records without reading them. See convex/lib/counts.ts.
app.use(aggregate);
// Remembers which changes to stored data have run. See convex/migrations.ts.
app.use(migrations);

export default app;
