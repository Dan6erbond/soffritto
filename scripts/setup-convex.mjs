// Runs before `npm run dev`. If no Convex is chosen yet, sets up one that runs
// on this machine without an account, so that the first start asks no questions.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const { CONVEX_DEPLOYMENT, CONVEX_DEPLOY_KEY, CONVEX_SELF_HOSTED_URL } =
	process.env;

if (!CONVEX_DEPLOYMENT && !CONVEX_DEPLOY_KEY && !CONVEX_SELF_HOSTED_URL) {
	// Also deploys the functions, so that the app finds them when it starts.
	// Without a terminal to ask in, Convex picks the local setup by itself.
	const { status } = spawnSync("npx convex dev --once", {
		shell: true,
		stdio: ["ignore", "inherit", "inherit"],
	});
	process.exitCode = status ?? 1;
}
