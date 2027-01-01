import { newSecrets } from "../../scripts/new-secrets.mjs";
import { serveAi } from "./ai-server";
import { buildApp, startApp } from "./app";
import { startConvex } from "./convex";
import { serveFoodData } from "./food-data";
import { getFreePort } from "./run";

/** Starts Convex and the built app before the tests, and stops them after. */
export default async function globalSetup() {
	const convex = await startConvex();
	const [foodData, ai] = await Promise.all([serveFoodData(), serveAi()]);
	const stop = async () => {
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
			}),
			buildApp(convex),
		]);
		const app = await startApp(port);
		// The tests run in other processes, which read these.
		process.env.E2E_BASE_URL = baseURL;
		process.env.E2E_CONVEX_URL = convex.url;
		process.env.E2E_AI_URL = `${ai.url}/v1`;

		return async () => {
			app.stop();
			await stop();
		};
	} catch (error) {
		await stop();
		throw error;
	}
}
