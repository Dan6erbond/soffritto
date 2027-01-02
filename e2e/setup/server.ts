import { createServer, type RequestListener } from "node:http";
import { hostName } from "./convex";
import { getFreePort } from "./run";

/** Runs a server next to the tests that stands in for one on the internet. */
export async function serveToConvex(answer: RequestListener) {
	const server = createServer(answer);
	const port = await getFreePort();
	await new Promise<void>((resolve) => server.listen(port, resolve));
	return {
		url: `http://${hostName}:${port}`,
		stop: () => {
			server.close();
		},
	};
}
