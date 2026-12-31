import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		include: ["convex/**/*.test.ts", "src/**/*.test.ts"],
		// As close to where Convex runs functions as it gets on this machine.
		environment: "edge-runtime",
		server: { deps: { inline: ["convex-test", "@convex-dev/better-auth"] } },
		env: {
			SITE_URL: "http://localhost:3000",
			BETTER_AUTH_SECRET: "only-for-tests-only-for-tests-only-for-tests",
			AI_KEYS_SECRET: "only-for-tests-only-for-tests-only-for-test",
			CONVEX_SITE_URL: "http://localhost:3211",
		},
	},
});
