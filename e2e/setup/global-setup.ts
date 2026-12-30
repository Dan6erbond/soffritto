import { randomBytes } from "node:crypto";
import { buildApp, startApp } from "./app";
import { startConvex } from "./convex";
import { getFreePort } from "./run";

/** Starts Convex and the built app before the tests, and stops them after. */
export default async function globalSetup() {
	const convex = await startConvex();
	try {
		const port = await getFreePort();
		const baseURL = `http://localhost:${port}`;
		await Promise.all([
			convex.deploy({
				SITE_URL: baseURL,
				BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
			}),
			buildApp(convex),
		]);
		const app = await startApp(port);
		// The tests run in other processes, which read these.
		process.env.E2E_BASE_URL = baseURL;
		process.env.E2E_CONVEX_URL = convex.url;

		return async () => {
			app.stop();
			await convex.stop();
		};
	} catch (error) {
		await convex.stop();
		throw error;
	}
}
