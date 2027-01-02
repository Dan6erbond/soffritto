import { createReadStream } from "node:fs";
import { serveToConvex } from "./server";

/** Serves a few foods of Open Tandoor Data to Convex, so that no test needs GitHub. */
export const serveFoodData = () =>
	serveToConvex((request, response) => {
		const file = request.url === "/de.json" ? "de.json" : "en.json";
		response.setHeader("Content-Type", "application/json");
		createReadStream(`e2e/open-tandoor-data/${file}`).pipe(response);
	});
