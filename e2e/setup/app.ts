import { spawn } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";
import { run } from "./run";

/** Builds the app for the given Convex. */
export function buildApp(convex: { url: string; siteUrl: string }) {
	// Vite prefers these over the ones in .env.local.
	return run("npm run build", {
		VITE_CONVEX_URL: convex.url,
		VITE_CONVEX_SITE_URL: convex.siteUrl,
	});
}

const logFile = "e2e/.output/app.log";

/** Runs the built app, the way it runs in production. */
export async function startApp(port: number) {
	mkdirSync("e2e/.output", { recursive: true });
	const log = openSync(logFile, "w");
	const server = spawn(process.execPath, [".output/server/index.mjs"], {
		env: { ...process.env, PORT: String(port) },
		stdio: ["ignore", log, log],
	});
	const stop = () => {
		server.kill();
	};

	const deadline = Date.now() + 30_000;
	while (Date.now() < deadline && server.exitCode === null) {
		const response = await fetch(`http://localhost:${port}/login`).catch(
			() => undefined,
		);
		if (response?.ok) return { stop };
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	stop();
	throw new Error(`The built app did not start. See ${logFile}.`);
}
