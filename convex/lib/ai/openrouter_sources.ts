import { EventType, type StreamChunk } from "@tanstack/ai";
import { z } from "zod";
import type { SearchSource } from "#/lib/ai/searches";

const EXCERPT_LENGTH = 4000;

const citationSchema = z
	.object({
		url_citation: z.object({
			url: z.string(),
			title: z.string().nullish(),
			content: z.string().nullish(),
		}),
	})
	.transform(({ url_citation: { url, title, content } }) => ({
		url,
		title: title ?? undefined,
		excerpt: content?.slice(0, EXCERPT_LENGTH),
	}));
const eventSchema = z.object({
	choices: z.array(
		z.object({
			delta: z.object({ annotations: z.unknown().array().nullish() }),
		}),
	),
});

function citationsIn(line: string): SearchSource[] {
	if (!line.startsWith("data:") || !line.includes("url_citation")) return [];
	try {
		const event = eventSchema.parse(JSON.parse(line.slice("data:".length)));
		return event.choices
			.flatMap(({ delta }) => delta.annotations ?? [])
			.flatMap((citation) => citationSchema.safeParse(citation).data ?? []);
	} catch {
		// The adapter reads the same line, and says what's wrong with it.
		return [];
	}
}

/**
 * The SDK of OpenRouter drops the sources of a search, so they're read from the raw answer
 * while it passes by.
 */
export async function fetchWithSources(
	request: RequestInfo | URL,
	init: RequestInit | undefined,
	onSources: (sources: SearchSource[]) => void,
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
				onSources(lines.flatMap(citationsIn));
				controller.enqueue(bytes);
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
