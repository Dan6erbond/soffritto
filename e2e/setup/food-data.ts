import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { hostName } from "./convex";
import { getFreePort } from "./run";

/** Serves a few foods of Open Tandoor Data to Convex, so that no test needs GitHub. */
export async function serveFoodData() {
	const server = createServer((request, response) => {
		const file = request.url === "/de.json" ? "de.json" : "en.json";
		response.setHeader("Content-Type", "application/json");
		createReadStream(`e2e/open-tandoor-data/${file}`).pipe(response);
	});
	const port = await getFreePort();
	await new Promise<void>((resolve) => server.listen(port, resolve));
	return {
		url: `http://${hostName}:${port}`,
		stop: () => {
			server.close();
		},
	};
}
