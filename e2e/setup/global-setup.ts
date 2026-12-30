import { randomBytes } from "node:crypto";
import { buildApp, startApp } from "./app";
import { startConvex } from "./convex";
import { serveFoodData } from "./food-data";
import { getFreePort } from "./run";

/** Starts Convex and the built app before the tests, and stops them after. */
export default async function globalSetup() {
	const convex = await startConvex();
	const foodData = await serveFoodData();
	const stop = async () => {
		foodData.stop();
		await convex.stop();
	};
	try {
		const port = await getFreePort();
		const baseURL = `http://localhost:${port}`;
		await Promise.all([
			convex.deploy({
				SITE_URL: baseURL,
				BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
				OPEN_TANDOOR_DATA_URL: foodData.url,
			}),
			buildApp(convex),
		]);
		const app = await startApp(port);
		// The tests run in other processes, which read this in playwright.config.ts.
		process.env.E2E_BASE_URL = baseURL;

		return async () => {
			app.stop();
			await stop();
		};
	} catch (error) {
		await stop();
		throw error;
	}
}
