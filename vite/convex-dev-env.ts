import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import type { Plugin } from "vite";

const run = promisify(execFile);

// npx is a .cmd file on Windows, which only starts through a shell.
const convexEnv = (...args: string[]) =>
	run("npx", ["convex", "env", ...args], { shell: true });

/**
 * Vite may move to the next free port. Give Convex the bound address and
 * create a session secret if the deployment doesn't have one yet.
 */
export function convexDevEnv(): Plugin {
	return {
		name: "convex-dev-env",
		apply: "serve",
		configureServer(server) {
			const { logger } = server.config;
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
