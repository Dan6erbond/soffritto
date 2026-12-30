import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import type { Plugin } from "vite";

const run = promisify(execFile);

// npx is a .cmd file on Windows, which only starts through a shell.
const convexEnv = (...args: string[]) =>
	run("npx", ["convex", "env", ...args], { shell: true });

async function waitForConvex(url: string, seconds: number) {
	const deadline = Date.now() + seconds * 1000;
	while (Date.now() < deadline) {
		const response = await fetch(`${url}/version`).catch(() => undefined);
		if (response?.ok) return true;
		await setTimeout(250);
	}
	return false;
}

/**
 * `npm run dev` starts Convex and the app at the same time. This holds the app
 * back until Convex answers.
 *
 * Then it sets what the Convex functions need to know in development: where the app
 * runs, and a secret for signing sessions if there is none yet.
 */
export function convexDevEnv(): Plugin {
	return {
		name: "convex-dev-env",
		apply: "serve",
		async configureServer(server) {
			const { logger, env } = server.config;
			const convexUrl: string | undefined = env.VITE_CONVEX_URL;
			if (convexUrl && !(await waitForConvex(convexUrl, 30))) {
				logger.error(`Convex does not answer at ${convexUrl}.`);
			}

			server.httpServer?.once("listening", async () => {
				const address = server.httpServer?.address();
				if (!address || typeof address === "string") return;
				try {
					const { stdout } = await convexEnv("list");
					if (!/^BETTER_AUTH_SECRET\b/m.test(stdout)) {
						const secret = randomBytes(32).toString("hex");
						await convexEnv("set", "BETTER_AUTH_SECRET", secret);
					}
					await convexEnv(
						"set",
						"SITE_URL",
						`http://localhost:${address.port}`,
					);
				} catch (error) {
					logger.error(
						`Could not set SITE_URL and BETTER_AUTH_SECRET in Convex: ${error}`,
					);
				}
			});
		},
	};
}
