import type { ServerResponse } from "node:http";
import { json } from "node:stream/consumers";
import { setTimeout as sleep } from "node:timers/promises";
import { serveToConvex } from "./server";

/** The only key that the server below takes. */
export const aiKey = "sk-e2e-right-key-1234";

/** Stands in for an AI provider with an OpenAI-compatible API and three models. */
export const serveAi = () =>
	serveToConvex(async (request, response) => {
		if (request.headers.authorization !== `Bearer ${aiKey}`) {
			response.writeHead(401).end();
			return;
		}
		if (request.url === "/v1/chat/completions") {
			const { messages } = (await json(request)) as ChatRequest;
			await writeAnswer(JSON.stringify(messages), response);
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

type ChatRequest = { messages: unknown[] };

/** What was asked last decides about the answer, so that tests can't disturb each other. */
async function writeAnswer(messages: string, response: ServerResponse) {
	const asked = (question: string) =>
		messages.lastIndexOf(question) > messages.lastIndexOf('"assistant"');
	if (asked("Break off")) {
		response.writeHead(500).end();
		return;
	}
	let isOpen = true;
	response.on("close", () => {
		isOpen = false;
	});
	response.setHeader("Content-Type", "text/event-stream");
	const send = (data: object) =>
		response.write(
			`data: ${JSON.stringify({ id: "1", object: "chat.completion.chunk", model: "basil", ...data })}\n\n`,
		);
	const use = (name: string, args: object) =>
		send({
			choices: [
				{
					index: 0,
					delta: {
						role: "assistant",
						tool_calls: [
							{
								index: 0,
								id: `call_${crypto.randomUUID()}`,
								type: "function",
								function: { name, arguments: JSON.stringify(args) },
							},
						],
					},
				},
			],
		});
	const write = (content: string) =>
		send({ choices: [{ index: 0, delta: { role: "assistant", content } }] });

	let finish_reason = "stop";
	if (messages.includes("Write a title")) {
		write("Counting steps");
	} else if (asked("Count to 40")) {
		for (let line = 1; line <= 40 && isOpen; line++) {
			write(`${line}. Step ${line}\n`);
			await sleep(200);
		}
	} else if (asked("Never stop")) {
		while (isOpen) {
			write("on and on ");
			await sleep(100);
		}
	} else if (asked("Add saffron")) {
		use("create_ingredient", {
			name: { en: "Saffron" },
			category: "herbs_and_spices",
		});
		finish_reason = "tool_calls";
	} else if (asked("Archive ")) {
		const id = messages.match(/.*Archive (\w+)/)?.[1];
		use("archive_ingredients", { ingredientIds: [id] });
		finish_reason = "tool_calls";
	} else if (asked("Which leek")) {
		use("ask_user", {
			question: "Green or white?",
			options: [{ label: "The green one" }, { label: "The white one" }],
		});
		finish_reason = "tool_calls";
	} else if (asked("Suggest something")) {
		write("Roast it.");
		use("suggest_reply", { text: "How long?" });
		finish_reason = "tool_calls";
	} else {
		write("Toast it with **butter**.");
	}
	send({ choices: [{ index: 0, delta: {}, finish_reason }] });
	response.end("data: [DONE]\n\n");
}
