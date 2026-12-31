import { LLMock } from "@copilotkit/aimock";
import { hostName } from "./convex";

/** The only key that the server below takes. */
export const aiKey = "sk-e2e-right-key-1234";

/** Stands in for an AI provider with an OpenAI-compatible API and three models. */
export async function serveAi() {
	const ai = new LLMock({
		// Convex calls it from its container.
		host: "0.0.0.0",
		port: 0,
		auth: { apiKeys: [aiKey] },
	});
	ai.on(
		{
			endpoint: "catalog",
			catalogRequest: { provider: "openai", path: "/v1/models" },
		},
		{
			status: 200,
			json: {
				data: [
					{ id: "basil-small", context_length: 32000 },
					{ id: "basil-large" },
					{ id: "whisper-1" },
				],
			},
		},
	);
	await ai.start();
	return { url: `http://${hostName}:${ai.port}`, stop: () => ai.stop() };
}
