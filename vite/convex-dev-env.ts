import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Plugin } from "vite";
import { newSecrets } from "../scripts/new-secrets.mjs";

const run = promisify(execFile);

// npx is a .cmd file on Windows, which only starts through a shell.
const convexEnv = (...args: string[]) =>
	run("npx", ["convex", "env", ...args], { shell: true });

/**
 * Vite may move to the next free port. Give Convex the bound address and
 * create any missing session and AI secrets for this deployment.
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
					for (const [name, secret] of Object.entries(newSecrets())) {
						if (new RegExp(`^${name}\\b`, "m").test(stdout)) continue;
						// After "=", because a secret can start with a hyphen.
						await convexEnv("set", `${name}=${secret}`);
					}
					await convexEnv(
						"set",
						"SITE_URL",
						`http://localhost:${address.port}`,
					);
				} catch (error) {
					logger.error(
						`Could not set SITE_URL and the secrets in Convex: ${error}`,
					);
				}
			});
		},
	};
}
