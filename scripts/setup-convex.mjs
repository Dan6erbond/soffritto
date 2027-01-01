// Runs before `npm run dev`. If no Convex is chosen yet, sets up one that runs
// on this machine without an account, so that the first start asks no questions.
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { loadEnvFile } from "node:process";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const { CONVEX_DEPLOYMENT, CONVEX_DEPLOY_KEY, CONVEX_SELF_HOSTED_URL } =
	process.env;

if (!CONVEX_DEPLOYMENT && !CONVEX_DEPLOY_KEY && !CONVEX_SELF_HOSTED_URL) {
	// Convex names anonymous deployments after the directory. Giving each new
	// checkout its own port pair prevents it from reusing a stopped checkout's ports.
	const servers = [createServer(), createServer()];
	await Promise.all(
		servers.map((server) => once(server.listen(0, "127.0.0.1"), "listening")),
	);
	const [cloudPort, sitePort] = servers.map((server) => server.address().port);
	await Promise.all(servers.map((server) => once(server.close(), "close")));

	// Also deploys the functions, so that the app finds them when it starts.
	// Without a terminal to ask in, Convex picks the local setup by itself.
	const { status } = spawnSync(
		`npx convex dev --once --local-cloud-port ${cloudPort} --local-site-port ${sitePort}`,
		{ shell: true, stdio: ["ignore", "inherit", "inherit"] },
	);
	process.exitCode = status ?? 1;
}
