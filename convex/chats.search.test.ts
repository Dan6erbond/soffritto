import { type AnyTextAdapter, chat, type ModelMessage } from "@tanstack/ai";
import { createAnthropicChat } from "@tanstack/ai-anthropic";
import { createGeminiChat } from "@tanstack/ai-gemini";
import { createMistralText } from "@tanstack/ai-mistral";
import { createOpenaiChat } from "@tanstack/ai-openai";
import {
	defineAIPersistence,
	defineMessageStore,
	withPersistence,
} from "@tanstack/ai-persistence";
import { afterEach, expect, test, vi } from "vitest";
import { sourcesOf } from "#/lib/ai/searches";
import { isRunByProvider, messagesOfChunks } from "#/lib/chats";
import { OpenRouterAdapter } from "./lib/ai/openrouter";
import {
	searchEvidence,
	searchTools,
	withEarlierSearches,
} from "./lib/ai/search";

afterEach(() => vi.unstubAllGlobals());

const page = { url: "https://example.com/leek", title: "All about leek" };
const adapters = {
	openai: createOpenaiChat("gpt-5" as never, "key"),
	anthropic: createAnthropicChat("claude-sonnet-4-5" as never, "key"),
	gemini: createGeminiChat("gemini-3-flash" as never, "key"),
	mistral: createMistralText("mistral-medium-latest" as never, "key"),
	openrouter: new OpenRouterAdapter("x/a", { apiKey: "key", readsPdfs: false }),
} as unknown as Record<string, AnyTextAdapter>;

/** How each provider's adapter saves a search. */
const searches: Record<string, object> = {
	openai: {
		sources: [page],
		openai: {
			webSearchCall: {
				type: "web_search_call",
				id: "ws_1",
				status: "completed",
				action: { type: "search", query: "leek", sources: [page] },
			},
		},
	},
	anthropic: {
		anthropic: {
			serverToolType: "web_search",
			resultBlockType: "web_search_tool_result",
			result: [
				{ type: "web_search_result", ...page, encrypted_content: "abc" },
			],
		},
	},
	gemini: { sources: [page], gemini: {} },
	openrouter: { sources: [page] },
};

const answerWithSearch = (from: string): ModelMessage => ({
	role: "assistant",
	id: "a",
	content: "Leek is in season.",
	toolCalls: [
		{
			id: "ws_1",
			type: "function",
			function: { name: "web_search", arguments: '{"query":"leek"}' },
			metadata: { providerExecuted: true, ...searches[from] },
		},
	],
	metadata: {
		tanstack: {
			source: {
				provider: adapters[from].name,
				model: adapters[from].model,
				api: (adapters[from] as { api?: string }).api,
			},
		},
	} as never,
});

/** What the provider of `to` is sent after a search with `from`. */
async function sentTo(to: string, from: string) {
	const sent: string[] = [];
	vi.stubGlobal("fetch", async (url: string | Request, init?: RequestInit) => {
		sent.push(await new Request(url, init).text());
		return new Response("", { status: 400 });
	});
	const adapter = adapters[to];
	const answer = chat({
		adapter,
		threadId: "a",
		messages: [
			{ role: "user", content: "Is leek in season?" },
			answerWithSearch(from),
			{ role: "user", content: "Where did you read that?" },
		],
		middleware: [withEarlierSearches(adapter)],
	});
	for await (const _ of answer);
	return sent[0];
}

const pairs = Object.keys(searches).flatMap((from) =>
	Object.keys(adapters).map((to) => [from, to]),
);

test.each(pairs)("a search with %s can be read by %s", async (from, to) => {
	const sent = await sentTo(to, from);
	expect(sent).toContain(page.url);
	expect(sent).toContain("Leek is in season.");
	const isOwn = from === to && from !== "gemini" && from !== "openrouter";
	// Its own search goes back as it was, and any other one as a plain call with a result.
	expect(/web_search_call|web_search_tool_result/.test(sent)).toBe(isOwn);
});

test.each([
	"citations",
	"usage",
] as const)("OpenRouter reports search through %s", async (evidence) => {
	const annotation = {
		type: "url_citation",
		url_citation: { ...page, content: "x".repeat(5000) },
	};
	const event = (delta: object, finish_reason: string | null = null) =>
		`data: ${JSON.stringify({ id: "1", created: 1, object: "chat.completion.chunk", model: "x/a", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
	const sent: { tools: unknown }[] = [];
	vi.stubGlobal("fetch", async (request: Request) => {
		sent.push(await request.json());
		const whole = [
			event({ role: "assistant", content: "In season." }),
			evidence === "citations"
				? event({ annotations: [annotation, annotation] })
				: `data: ${JSON.stringify({
						id: "1",
						created: 1,
						object: "chat.completion.chunk",
						model: "x/a",
						choices: [],
						usage: {
							prompt_tokens: 10,
							completion_tokens: 10,
							total_tokens: 20,
							server_tool_use_details: { web_search_requests: 1 },
						},
					})}\n\n`,
			event({}, "stop"),
			"data: [DONE]\n\n",
		].join("");
		// Networks cut wherever they like.
		const bytes = new TextEncoder().encode(whole);
		const body = new ReadableStream({
			start(stream) {
				for (let at = 0; at < bytes.length; at += 100)
					stream.enqueue(bytes.slice(at, at + 100));
				stream.close();
			},
		});
		return new Response(body, {
			headers: { "content-type": "text/event-stream" },
		});
	});
	const chunks = [];
	let saved: ModelMessage[] = [];
	const recorded = searchEvidence();
	const tool = searchTools.openrouter?.() ?? expect.fail("It has no search.");
	for await (const chunk of chat({
		adapter: adapters.openrouter,
		threadId: "a",
		tools: [tool],
		messages: [{ role: "user", content: "Is leek in season?" }],
		middleware: [
			recorded.middleware,
			withPersistence(
				defineAIPersistence({
					stores: {
						messages: defineMessageStore({
							loadThread: async () => [],
							saveThread: async (_thread, transcript) => {
								saved = transcript.map(recorded.include);
							},
						}),
					},
				}),
			),
		],
	})) {
		chunks.push(chunk);
	}
	expect(sent).toHaveLength(1);
	expect(sent[0].tools).toEqual([{ type: "openrouter:web_search" }]);
	const parts = messagesOfChunks(chunks).flatMap(({ parts }) => parts);
	const search = parts.find((part) => part.type === "tool-call");
	expect(search && isRunByProvider(search)).toBe(true);
	expect(sourcesOf(search?.metadata)).toEqual(
		evidence === "citations" ? [{ ...page, excerpt: "x".repeat(4000) }] : [],
	);
	expect(saved).toContainEqual(
		expect.objectContaining({ role: "assistant", content: "In season." }),
	);
	expect(saved.flatMap(({ toolCalls }) => toolCalls ?? [])).toContainEqual(
		expect.objectContaining({
			metadata: expect.objectContaining({ providerExecuted: true }),
		}),
	);
	expect(parts).toContainEqual(
		expect.objectContaining({ type: "text", content: "In season." }),
	);
});

test("only addresses of the web count as sources", () => {
	const sources = [{ url: "javascript:alert(1)" }, page, page, "nonsense"];
	expect(sourcesOf({ sources })).toEqual([page]);
	expect(sourcesOf(undefined)).toEqual([]);
});
