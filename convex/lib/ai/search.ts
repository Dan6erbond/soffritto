import {
	type AnyTextAdapter,
	defineChatMiddleware,
	type ModelMessage,
	type ProviderTool,
} from "@tanstack/ai";
import { webSearchTool as anthropicSearch } from "@tanstack/ai-anthropic/tools";
import { googleSearchTool } from "@tanstack/ai-gemini/tools";
import { webSearchTool as openaiSearch } from "@tanstack/ai-openai/tools";
import { webSearchTool as openRouterSearch } from "@tanstack/ai-openrouter/tools";
import { omit, partition } from "es-toolkit";
import { z } from "zod";
import { sourcesOf } from "#/lib/ai/searches";
import { isRunByProvider } from "#/lib/chats";
import type { AiProviderType } from "#/lib/schemas/ai-provider";

const SEARCHES_PER_ANSWER = 3;

/** The search that a provider runs by itself. The others have none. */
export const searchTools: Partial<
	Record<AiProviderType, () => ProviderTool<string, string>>
> = {
	openai: () => openaiSearch({ type: "web_search" }),
	anthropic: () =>
		anthropicSearch({
			type: "web_search_20250305",
			name: "web_search",
			max_uses: SEARCHES_PER_ANSWER,
		}),
	gemini: () => googleSearchTool(),
	openrouter: () => openRouterSearch(),
};

const sourceSchema = z.object({
	tanstack: z.object({
		source: z.object({ provider: z.string(), model: z.string() }),
	}),
});

/** Anthropic and OpenAI take back their own searches, as long as the model is the same. */
function canReplay(
	{ metadata }: ModelMessage,
	{ name, model }: AnyTextAdapter,
) {
	const source = sourceSchema.safeParse(metadata).data?.tanstack.source;
	return (
		(name === "anthropic" || name === "openai") &&
		source?.provider === name &&
		source.model === model
	);
}

/** Makes the searches in a message calls of a normal tool with a result, which all can read. */
function withPlainSearches(message: ModelMessage): ModelMessage[] {
	const [searches, calls] = partition(message.toolCalls ?? [], isRunByProvider);
	if (searches.length === 0) return [message];
	const rest: ModelMessage = {
		...omit(message, ["toolCalls", "blockOrder"]),
		...(calls.length > 0 && { toolCalls: calls }),
	};
	const source = sourceSchema.safeParse(message.metadata).data;
	return [
		{
			role: "assistant",
			content: null,
			toolCalls: searches.map(({ id, function: { arguments: input } }) => ({
				id,
				type: "function",
				function: { name: "web_search", arguments: input || "{}" },
			})),
			...(source && { metadata: source }),
		},
		...searches.map(
			({ id, metadata }): ModelMessage => ({
				role: "tool",
				toolCallId: id,
				content: JSON.stringify(sourcesOf(metadata)),
			}),
		),
		...(rest.content?.length || rest.toolCalls ? [rest] : []),
	];
}

/**
 * Lets every model see what was searched and found before. Providers drop the searches of
 * others, or refuse them. Only for the call: the saved messages stay as they are.
 */
export const withEarlierSearches = (adapter: AnyTextAdapter) =>
	defineChatMiddleware({
		name: "soffritto/searches",
		onConfig: (_ctx, { messages, providerMessages = messages }) => ({
			providerMessages: providerMessages.flatMap((message) =>
				canReplay(message, adapter) ? message : withPlainSearches(message),
			),
		}),
	});
