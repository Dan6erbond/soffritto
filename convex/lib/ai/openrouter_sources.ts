import { EventType, type StreamChunk } from "@tanstack/ai";
import { z } from "zod";
import type { SearchSource } from "#/lib/ai/searches";

const EXCERPT_LENGTH = 4000;

const citationFields = z.object({
	url: z.string(),
	title: z.string().nullish(),
	content: z.string().nullish(),
});
const citationSchema = z
	.union([
		z
			.object({ url_citation: citationFields })
			.transform(({ url_citation }) => url_citation),
		citationFields.extend({ type: z.literal("url_citation") }),
	])
	.transform(({ url, title, content }) => ({
		url,
		title: title ?? undefined,
		excerpt: content?.slice(0, EXCERPT_LENGTH),
	}));
const annotated = z.object({ annotations: z.unknown().array().nullish() });
const eventSchema = z.object({
	choices: z
		.array(
			z.object({ delta: annotated.nullish(), message: annotated.nullish() }),
		)
		.optional(),
	usage: z
		.object({
			server_tool_use_details: z
				.object({
					web_search_requests: z.number().int().nonnegative().optional(),
				})
				.nullish(),
		})
		.nullish(),
});

function searchIn(line: string) {
	if (
		!line.startsWith("data:") ||
		(!line.includes("url_citation") && !line.includes("web_search_requests"))
	)
		return;
	try {
		const event = eventSchema.parse(JSON.parse(line.slice("data:".length)));
		const sources = (event.choices ?? [])
			.flatMap(({ delta, message }) => [
				...(delta?.annotations ?? []),
				...(message?.annotations ?? []),
			])
			.flatMap((citation) => citationSchema.safeParse(citation).data ?? []);
		return {
			sources,
			requests: event.usage?.server_tool_use_details?.web_search_requests ?? 0,
		};
	} catch {
		// The adapter reads the same line, and says what's wrong with it.
		return;
	}
}

/**
 * The SDK of OpenRouter drops the sources of a search, so they're read from the raw answer
 * while it passes by.
 */
export async function fetchWithSources(
	request: RequestInfo | URL,
	init: RequestInit | undefined,
	onSearch: (search: { sources: SearchSource[]; requests: number }) => void,
) {
	const response = await fetch(request, init);
	if (!response.body) return response;
	const decoder = new TextDecoder();
	let rest = "";
	const body = response.body.pipeThrough(
		new TransformStream<Uint8Array, Uint8Array>({
			transform(bytes, controller) {
				const lines = (rest + decoder.decode(bytes, { stream: true })).split(
					"\n",
				);
				rest = lines.pop() ?? "";
				for (const line of lines) {
					const search = searchIn(line);
					if (search) onSearch(search);
				}
				controller.enqueue(bytes);
			},
			flush() {
				const search = searchIn(rest + decoder.decode());
				if (search) onSearch(search);
			},
		}),
	);
	return new Response(body, response);
}

/** The same form that the adapters of the other providers give a search. */
export function searchChunks(
	sources: SearchSource[],
	{ model, messageId }: { model: string; messageId?: string },
): StreamChunk[] {
	const call = {
		toolCallId: `search_${crypto.randomUUID().replaceAll("-", "")}`,
		toolCallName: "web_search",
		model,
		timestamp: Date.now(),
	};
	return [
		{
			...call,
			type: EventType.TOOL_CALL_START,
			parentMessageId: messageId,
			metadata: { providerExecuted: true, sources },
		},
		{ ...call, type: EventType.TOOL_CALL_END, input: {} },
	];
}
