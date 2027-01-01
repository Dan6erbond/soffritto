import {
	type AuthFunctions,
	createClient,
	type GenericCtx,
} from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { type BetterAuthOptions, betterAuth } from "better-auth/minimal";
import { admin } from "better-auth/plugins/admin";
import { username } from "better-auth/plugins/username";
import { components, internal } from "../_generated/api";
import type { DataModel } from "../_generated/dataModel";
import { env } from "../_generated/server";
import authSchema from "../betterAuth/schema";
import { authConfig } from "./auth_config";
import { makeFirstUserAdmin } from "./instance";

const adminPlugin = admin();

// The type breaks a circle: these functions are made from `authComponent`.
const authFunctions: AuthFunctions = internal.auth;

export const authComponent = createClient<DataModel, typeof authSchema>(
	components.betterAuth,
	{
		local: { schema: authSchema },
		authFunctions,
		triggers: { user: { onCreate: makeFirstUserAdmin } },
	},
);

/** Apart from `createAuth`, because the component can't read our environment variables. */
export function createAuthOptions(ctx: GenericCtx<DataModel>) {
	const siteUrl = env.SITE_URL ? new URL(env.SITE_URL) : undefined;
	// Browsers share localhost cookies across ports, even between worktrees.
	const cookiePrefix =
		siteUrl?.hostname === "localhost" && siteUrl.port
			? `better-auth-${siteUrl.port}`
			: undefined;
	return {
		baseURL: env.SITE_URL,
		secret: env.BETTER_AUTH_SECRET,
		advanced: { cookiePrefix },
		// SITE_URL is always trusted.
		trustedOrigins: env.TRUSTED_ORIGINS?.split(",") ?? [],
		database: authComponent.adapter(ctx),
		emailAndPassword: { enabled: true },
		// People manage users through convex/admin.ts, which knows our rules, such as that the
		// last admin stays one. Better Auth's own addresses would go around them.
		disabledPaths: Object.values(adminPlugin.endpoints).map(({ path }) => path),
		plugins: [username(), adminPlugin, convex({ authConfig })],
	} satisfies BetterAuthOptions;
}

export const createAuth = (ctx: GenericCtx<DataModel>) =>
	betterAuth(createAuthOptions(ctx));
