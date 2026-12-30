import { execFile } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import type { Plugin } from "vite";

const run = promisify(execFile);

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
 * back until Convex answers, then tells Convex where the app runs, by setting
 * its SITE_URL.
 */
export function convexSiteUrl(): Plugin {
	return {
		name: "convex-site-url",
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
				const url = `http://localhost:${address.port}`;
				try {
					// npx is a .cmd file on Windows, which only starts through a shell.
					await run("npx", ["convex", "env", "set", "SITE_URL", url], {
						shell: true,
					});
				} catch (error) {
					logger.error(`Could not set SITE_URL in Convex: ${error}`);
				}
			});
		},
	};
}
