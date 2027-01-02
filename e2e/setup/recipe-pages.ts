import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { getFreePort } from "./run";

/** Serves the sample pages in `e2e/recipe-pages/`, so that no test needs a real site. */
export async function serveRecipePages(host: string) {
	const port = await getFreePort();
	const origin = `http://${host}:${port}`;
	const server = createServer(async ({ url = "" }, response) => {
		const { pathname } = new URL(url, origin);
		// Never answers.
		if (pathname === "/slow") return;
		if (pathname === "/moved") {
			response.writeHead(302, { Location: `${origin}/pancakes.html` }).end();
			return;
		}
		if (pathname === "/into-the-network") {
			response.writeHead(302, { Location: "http://192.168.0.1/" }).end();
			return;
		}
		if (pathname === "/pancakes.png") {
			response.setHeader("Content-Type", "image/png");
			response.end(await readFile("public/apple-touch-icon.png"));
			return;
		}
		const page = await readFile(`e2e/recipe-pages${pathname}`, "utf8").catch(
			() => undefined,
		);
		response.statusCode = page ? 200 : 404;
		response.setHeader("Content-Type", "text/html; charset=utf-8");
		response.end(page?.replaceAll("{{origin}}", origin));
	});
	await new Promise<void>((resolve) => server.listen(port, resolve));
	return {
		origin,
		stop: () => {
			server.closeAllConnections();
			server.close();
		},
	};
}
