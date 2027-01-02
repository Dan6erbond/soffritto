import { newSecrets } from "../../scripts/new-secrets.mjs";
import { serveAi } from "./ai-server";
import { buildApp, startApp } from "./app";
import { hostName, startConvex } from "./convex";
import { serveFoodData } from "./food-data";
import { serveRecipePages } from "./recipe-pages";
import { getFreePort } from "./run";

/** Starts Convex and the built app before the tests, and stops them after. */
export default async function globalSetup() {
	const convex = await startConvex();
	const [foodData, ai, recipePages] = await Promise.all([
		serveFoodData(),
		serveAi(),
		serveRecipePages(hostName),
	]);
	const stop = async () => {
		recipePages.stop();
		foodData.stop();
		await ai.stop();
		await convex.stop();
	};
	try {
		const port = await getFreePort();
		const baseURL = `http://localhost:${port}`;
		await Promise.all([
			convex.deploy({
				SITE_URL: baseURL,
				...newSecrets(),
				// The server for the AI tests runs on this machine.
				AI_ALLOW_PRIVATE_ADDRESSES: "true",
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
		process.env.E2E_AI_URL = `${ai.url}/v1`;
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
