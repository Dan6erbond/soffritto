import type { ContentPart } from "@tanstack/ai";
import { OpenRouterTextAdapter } from "@tanstack/ai-openrouter";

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
		super({ apiKey, defaultModelOptions: { plugins } }, model as KnownModel);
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
