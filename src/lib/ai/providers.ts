import { mapValues } from "es-toolkit";
import type { IconName } from "lucide-react/dynamic";
import type { AiAbility, AiProviderType } from "../schemas/ai-provider";

interface AiProviderInfo {
	/** A proper name, the same in every language. */
	name: string;
	icon: IconName;
	/** Where people get a key, or read how to set up their server. */
	link: string;
	/** What its models can do, as far as the provider doesn't say it itself. */
	usualAbilities: AiAbility[];
	canTranscribe: boolean;
	/** Can search the web by itself. Its tool is in `convex/lib/ai/search.ts`. */
	canSearch?: true;
	/** Turns PDFs into text for models that can't read them, for free. */
	convertsPdfs?: true;
	/** Picked for a new connection, if the provider has them. */
	suggested: {
		id: string;
		/** Only if the provider doesn't report it. */
		contextWindow?: number;
	}[];
}

/**
 * Every provider that people can connect. A new one is an entry here and in
 * `aiProviderTypeSchema`, with an adapter and a model list in `convex/lib/ai/`.
 */
export const aiProviders: Record<AiProviderType, AiProviderInfo> = {
	openrouter: {
		name: "OpenRouter",
		icon: "route",
		link: "https://openrouter.ai/settings/keys",
		usualAbilities: [],
		canTranscribe: true,
		canSearch: true,
		convertsPdfs: true,
		suggested: [
			{ id: "anthropic/claude-sonnet-5.6" },
			{ id: "google/gemini-4-hydrogen" },
		],
	},
	openai: {
		name: "OpenAI",
		icon: "sparkles",
		link: "https://platform.openai.com/api-keys",
		usualAbilities: ["photos", "pdfs", "tools"],
		canTranscribe: true,
		canSearch: true,
		suggested: [
			{ id: "gpt-6.2-sol", contextWindow: 1_050_000 },
			{ id: "gpt-6-luna", contextWindow: 1_050_000 },
			{ id: "gpt-transcribe" },
		],
	},
	anthropic: {
		name: "Anthropic",
		icon: "asterisk",
		link: "https://platform.claude.com/settings/keys",
		usualAbilities: ["photos", "pdfs", "tools"],
		canTranscribe: false,
		canSearch: true,
		suggested: [{ id: "claude-sonnet-5-6" }, { id: "claude-haiku-5-5" }],
	},
	gemini: {
		name: "Google Gemini",
		icon: "gem",
		link: "https://aistudio.google.com/apikey",
		usualAbilities: ["photos", "pdfs", "tools"],
		canTranscribe: false,
		canSearch: true,
		suggested: [{ id: "gemini-4-hydrogen" }, { id: "gemini-3.8-flash" }],
	},
	mistral: {
		name: "Mistral",
		icon: "wind",
		link: "https://console.mistral.ai/api-keys",
		usualAbilities: ["tools"],
		canTranscribe: false,
		suggested: [{ id: "mistral-medium-latest" }],
	},
	groq: {
		name: "Groq",
		icon: "zap",
		link: "https://console.groq.com/keys",
		usualAbilities: ["tools"],
		canTranscribe: true,
		suggested: [
			{ id: "openai/gpt-oss-120b" },
			{ id: "whisper-large-v3-turbo" },
		],
	},
	grok: {
		name: "xAI Grok",
		icon: "orbit",
		link: "https://console.x.ai",
		usualAbilities: ["photos", "tools"],
		canTranscribe: true,
		suggested: [{ id: "grok-4.7" }],
	},
	ollama: {
		name: "Ollama",
		icon: "server",
		link: "https://docs.ollama.com/openai",
		usualAbilities: [],
		canTranscribe: false,
		suggested: [],
	},
	openaiCompatible: {
		name: "OpenAI-compatible",
		icon: "plug",
		link: "https://platform.openai.com/docs/api-reference/models/list",
		usualAbilities: [],
		canTranscribe: true,
		suggested: [],
	},
};

export const aiProviderLabels = mapValues(
	aiProviders,
	({ name }) =>
		() =>
			name,
);
export const aiProviderIcons = mapValues(aiProviders, ({ icon }) => icon);
