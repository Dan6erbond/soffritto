import { serveToConvex } from "./server";

/** The only key that the server below takes. */
export const aiKey = "sk-e2e-right-key-1234";

/** Stands in for an AI provider with an OpenAI-compatible API and three models. */
export const serveAi = () =>
	serveToConvex((request, response) => {
		if (request.headers.authorization !== `Bearer ${aiKey}`) {
			response.writeHead(401).end();
			return;
		}
		if (request.url !== "/v1/models") {
			response.writeHead(404).end();
			return;
		}
		response.setHeader("Content-Type", "application/json");
		response.end(
			JSON.stringify({
				data: [
					{ id: "basil-small", context_length: 32000 },
					{ id: "basil-large" },
					{ id: "whisper-1" },
				],
			}),
		);
	});
