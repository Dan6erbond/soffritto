import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Plugin } from "vite";

const run = promisify(execFile);

/** Tells the Convex deployment where the dev server runs, by setting its SITE_URL. */
export function convexSiteUrl(): Plugin {
	return {
		name: "convex-site-url",
		apply: "serve",
		configureServer(server) {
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
					server.config.logger.error(
						`Could not set SITE_URL in Convex: ${error}`,
					);
				}
			});
		},
	};
}
