import { GROK_TRANSCRIPTION_MODELS } from "@tanstack/ai-grok";
import { GROQ_TRANSCRIPTION_MODELS } from "@tanstack/ai-groq";
import { OPENAI_TRANSCRIPTION_MODELS } from "@tanstack/ai-openai";
import { sortBy, uniqBy } from "es-toolkit";
import { z } from "zod";
import {
	type AiAbility,
	type AiConnection,
	type AiProviderType,
	type AvailableModel,
	aiModelKindSchema,
	type ConnectionFor,
} from "#/lib/schemas/ai-provider";
import { fail } from "../errors";

const TIMEOUT = 10_000;

interface ModelList {
	url: string;
	headers?: Record<string, string>;
	/** Turns an answer into our shape, and fails if it isn't a list. */
	read: (answer: unknown) => AvailableModel[];
}

/** Some providers say 0 or null for what they don't know. */
const tokens = z
	.number()
	.nullish()
	.transform((value) => value || undefined);

const abilitiesOf = (reported: Record<AiAbility, boolean>) =>
	(Object.keys(reported) as AiAbility[]).filter((key) => reported[key]);

/** Providers in the style of OpenAI, which report little more than the name. */
const plainList = (transcriptionModels: readonly string[]) => {
	const answer = z.object({
		data: z.array(
			z.object({
				id: z.string(),
				context_length: tokens, // xAI
				context_window: tokens, // Groq
			}),
		),
	});
	return (list: unknown): AvailableModel[] =>
		answer.parse(list).data.map(({ id, context_length, context_window }) => {
			const kind = transcriptionModels.includes(id) ? "transcription" : "text";
			return {
				id,
				contextWindow:
					kind === "transcription"
						? undefined
						: (context_length ?? context_window),
				kind,
			};
		});
};

const bearer = (key: string | undefined): Record<string, string> =>
	key ? { Authorization: `Bearer ${key}` } : {};

const supported = z.object({ supported: z.boolean() });
const anthropicAnswer = z.object({
	data: z.array(
		z.object({
			id: z.string(),
			max_input_tokens: tokens,
			capabilities: z
				.object({ image_input: supported, pdf_input: supported })
				.nullish(),
		}),
	),
});

const geminiAnswer = z.object({
	models: z.array(
		z.object({
			name: z.string(),
			inputTokenLimit: tokens,
			supportedGenerationMethods: z.array(z.string()).default([]),
		}),
	),
});

const mistralAnswer = z.object({
	data: z.array(
		z.object({
			id: z.string(),
			max_context_length: tokens,
			capabilities: z.object({
				completion_chat: z.boolean().default(false),
				function_calling: z.boolean().default(false),
				vision: z.boolean().default(false),
			}),
		}),
	),
});

const openRouterAnswer = z.object({
	data: z.array(
		z.object({
			id: z.string(),
			context_length: tokens,
			architecture: z.object({
				input_modalities: z.array(z.string()),
				output_modalities: z.array(z.string()),
			}),
			supported_parameters: z.array(z.string()).nullish(),
		}),
	),
});

const readOpenRouter = (answer: unknown): AvailableModel[] =>
	openRouterAnswer
		.parse(answer)
		// These only answer hours later.
		.data.filter(({ id }) => !id.endsWith(":batch"))
		.flatMap(({ id, context_length, architecture, supported_parameters }) => {
			const { input_modalities, output_modalities } = architecture;
			const kind = aiModelKindSchema.options.find((kind) =>
				output_modalities.includes(kind),
			);
			if (!kind) return [];
			return {
				id,
				contextWindow: context_length,
				abilities:
					kind === "transcription"
						? []
						: abilitiesOf({
								photos: input_modalities.includes("image"),
								pdfs: input_modalities.includes("file"),
								tools: !!supported_parameters?.includes("tools"),
								// OpenRouter searches for models that can't.
								search: !!supported_parameters?.includes("tools"),
							}),
				kind,
			};
		});

const OPENROUTER = "https://openrouter.ai/api/v1/models";

/** One provider can have several lists. The first one has to refuse a wrong key. */
const modelLists: {
	[Type in AiProviderType]: (
		connection: ConnectionFor<Type>,
	) => [ModelList, ...ModelList[]];
} = {
	openai: ({ apiKey }) => [
		{
			url: "https://api.openai.com/v1/models",
			headers: bearer(apiKey),
			read: plainList(OPENAI_TRANSCRIPTION_MODELS),
		},
	],
	anthropic: ({ apiKey }) => [
		{
			url: "https://api.anthropic.com/v1/models?limit=1000",
			headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
			read: (answer) =>
				anthropicAnswer
					.parse(answer)
					.data.map(({ id, max_input_tokens, capabilities }) => ({
						id,
						contextWindow: max_input_tokens,
						abilities:
							capabilities &&
							abilitiesOf({
								photos: capabilities.image_input.supported,
								pdfs: capabilities.pdf_input.supported,
								tools: true,
								// It has to be turned on for the key first.
								search: false,
							}),
						kind: "text" as const,
					}))
					.map(({ abilities, ...model }) => ({
						...model,
						abilities: abilities ?? undefined,
					})),
		},
	],
	gemini: ({ apiKey }) => [
		{
			url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
			headers: { "x-goog-api-key": apiKey },
			read: (answer) =>
				geminiAnswer
					.parse(answer)
					.models.filter(({ supportedGenerationMethods }) =>
						supportedGenerationMethods.includes("generateContent"),
					)
					.map(({ name, inputTokenLimit }) => ({
						id: name.replace(/^models\//, ""),
						contextWindow: inputTokenLimit,
						kind: "text" as const,
					})),
		},
	],
	mistral: ({ apiKey }) => [
		{
			url: "https://api.mistral.ai/v1/models",
			headers: bearer(apiKey),
			read: (answer) =>
				mistralAnswer
					.parse(answer)
					.data.filter(({ capabilities }) => capabilities.completion_chat)
					.map(({ id, max_context_length, capabilities }) => ({
						id,
						contextWindow: max_context_length,
						abilities: abilitiesOf({
							photos: capabilities.vision,
							// It reads them with the same eyes as photos.
							pdfs: capabilities.vision,
							tools: capabilities.function_calling,
							search: false,
						}),
						kind: "text" as const,
					})),
		},
	],
	groq: ({ apiKey }) => [
		{
			url: "https://api.groq.com/openai/v1/models",
			headers: bearer(apiKey),
			read: plainList(GROQ_TRANSCRIPTION_MODELS),
		},
	],
	grok: ({ apiKey }) => [
		{
			url: "https://api.x.ai/v1/models",
			headers: bearer(apiKey),
			read: plainList(GROK_TRANSCRIPTION_MODELS),
		},
	],
	openrouter: ({ apiKey }) => [
		{
			url: `${OPENROUTER}/user`,
			headers: bearer(apiKey),
			read: readOpenRouter,
		},
		{
			url: `${OPENROUTER}?output_modalities=transcription`,
			read: readOpenRouter,
		},
	],
	ollama: ({ baseUrl, apiKey }) => [
		{
			url: `${baseUrl}/models`,
			headers: bearer(apiKey),
			read: plainList([]),
		},
	],
	openaiCompatible: ({ baseUrl, apiKey }) => [
		{
			url: `${baseUrl}/models`,
			headers: bearer(apiKey),
			read: plainList(OPENAI_TRANSCRIPTION_MODELS),
		},
	],
};

/** Null if there is no list. Fails if the key was rejected. */
async function fetchList({ url, headers, read }: ModelList) {
	const response = await fetch(url, {
		headers,
		// Another address could be one that isn't allowed, and would get the key.
		redirect: "manual",
		signal: AbortSignal.timeout(TIMEOUT),
	}).catch(() => null);
	// Google and xAI answer with 400 to a wrong key.
	if (response?.status === 400 || response?.status === 401) {
		fail("ai_key_rejected");
	}
	if (!response?.ok) return null;
	try {
		return read(await response.json());
	} catch {
		// Anything can answer at an address that people type in.
		return null;
	}
}

export async function fetchModels(connection: AiConnection) {
	const lists = modelLists[connection.type](connection as never);
	const [main, ...others] = await Promise.all(lists.map(fetchList));
	if (!main) return null;
	const models = [main, ...others].flatMap((list) => list ?? []);
	return sortBy(
		uniqBy(models, ({ id }) => id),
		["id"],
	);
}
