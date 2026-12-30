import { convexBetterAuthReactStart } from "@convex-dev/better-auth/react-start";
import { env } from "./env";

const auth = convexBetterAuthReactStart({
	convexUrl: env.convexUrl,
	convexSiteUrl: env.convexSiteUrl,
});

export const { getToken } = auth;

let signingKey: Promise<void> | undefined;

/**
 * Makes sure that the key for signing Convex tokens exists, by asking for the
 * public keys once. Better Auth creates the key when it's first needed, and
 * after the first sign-up several requests need it at once. Each would create
 * its own, and Convex would refuse tokens signed with a key it hasn't seen.
 */
function ensureSigningKey() {
	signingKey ??= fetch(`${env.convexSiteUrl}/api/auth/convex/jwks`)
		.then((response) => {
			if (!response.ok) throw new Error(`Convex answered ${response.status}`);
		})
		.catch((error) => {
			signingKey = undefined;
			console.error("Could not prepare the key for signing in:", error);
		});
	return signingKey;
}

export async function handler(request: Request) {
	await ensureSigningKey();
	return auth.handler(request);
}
