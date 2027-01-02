import { HTTPClient } from "@openrouter/sdk";
import type { ContentPart } from "@tanstack/ai";
import { OpenRouterTextAdapter } from "@tanstack/ai-openrouter";
import type { SearchSource } from "#/lib/ai/searches";
import { fetchWithSources, searchChunks } from "./openrouter_sources";

/** The package names only the models it knows, and doesn't export the type. */
type KnownModel = ConstructorParameters<typeof OpenRouterTextAdapter>[1];

/**
 * The package has two adapters: this one refuses PDFs, although OpenRouter takes them,
 * and the other one refuses the web search.
 */
export class OpenRouterAdapter extends OpenRouterTextAdapter<KnownModel> {
	constructor(
		model: string,
		{ apiKey, readsPdfs }: { apiKey: string; readsPdfs: boolean },
	) {
		// Without a choice, OpenRouter charges for every page that a model can't read.
		const engine = readsPdfs ? ("native" as const) : ("cloudflare-ai" as const);
		const plugins = [{ id: "file-parser" as const, pdf: { engine } }];
		const search = { sources: [] as SearchSource[], requests: 0 };
		const httpClient = new HTTPClient({
			fetcher: (request, init) =>
				fetchWithSources(request, init, ({ sources, requests }) => {
					search.sources.push(...sources);
					search.requests = Math.max(search.requests, requests);
				}),
		});
		super(
			{ apiKey, httpClient, defaultModelOptions: { plugins } },
			model as KnownModel,
		);
		this.search = search;
	}

	/** What the answer that is being written has found on the web. */
	private readonly search: { sources: SearchSource[]; requests: number };

	override async *chatStream(
		options: Parameters<OpenRouterTextAdapter<KnownModel>["chatStream"]>[0],
	) {
		this.search.sources.length = 0;
		this.search.requests = 0;
		let messageId: string | undefined;
		for await (const chunk of super.chatStream(options)) {
			if (chunk.type === "TEXT_MESSAGE_START") messageId = chunk.messageId;
			if (
				chunk.type === "RUN_FINISHED" &&
				(this.search.sources.length > 0 || this.search.requests > 0)
			) {
				yield* searchChunks([...this.search.sources], {
					model: this.model,
					messageId,
				});
			}
			yield chunk;
		}
	}

	protected override convertContentPart(part: ContentPart) {
		if (part.type !== "document" || part.source.type !== "data") {
			return super.convertContentPart(part);
		}
		const { mimeType, value } = part.source;
		const fileData = `data:${mimeType};base64,${value}`;
		return {
			type: "file" as const,
			file: { filename: "document.pdf", fileData },
		};
	}
}
