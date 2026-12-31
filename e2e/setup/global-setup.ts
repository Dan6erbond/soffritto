import { randomBytes } from "node:crypto";
import { buildApp, startApp } from "./app";
import { hostName, startConvex } from "./convex";
import { serveFoodData } from "./food-data";
import { serveRecipePages } from "./recipe-pages";
import { getFreePort } from "./run";

/** Starts Convex and the built app before the tests, and stops them after. */
export default async function globalSetup() {
	const convex = await startConvex();
	const foodData = await serveFoodData();
	const recipePages = await serveRecipePages(hostName);
	const stop = async () => {
		recipePages.stop();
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
				// Where Docker finds this machine differs from one to the next.
				IMPORT_LOCAL_ADDRESSES: "10.0.0.0/8,172.16.0.0/12,192.168.0.0/16",
			}),
			buildApp(convex),
		]);
		const app = await startApp(port);
		// The tests run in other processes, which read these.
		process.env.E2E_BASE_URL = baseURL;
		process.env.E2E_CONVEX_URL = convex.url;
		process.env.E2E_RECIPE_PAGES_URL = recipePages.origin;

		return async () => {
			app.stop();
			await stop();
		};
	} catch (error) {
		await stop();
		throw error;
	}
}
