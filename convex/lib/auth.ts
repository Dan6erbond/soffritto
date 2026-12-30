import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth/minimal";
import { username } from "better-auth/plugins/username";
import { components } from "../_generated/api";
import type { DataModel } from "../_generated/dataModel";
import { authConfig } from "./auth_config";

export const authComponent = createClient<DataModel>(components.betterAuth);

export function createAuth(ctx: GenericCtx<DataModel>) {
	return betterAuth({
		// Both are unset while the functions are first deployed, before anyone can sign in.
		baseURL: process.env.SITE_URL,
		secret: process.env.BETTER_AUTH_SECRET,
		// Other addresses of the app, separated by commas. SITE_URL is always trusted.
		trustedOrigins: process.env.TRUSTED_ORIGINS?.split(",") ?? [],
		database: authComponent.adapter(ctx),
		emailAndPassword: { enabled: true },
		plugins: [username(), convex({ authConfig })],
	});
}
