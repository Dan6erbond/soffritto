import type { AnyTextAdapter } from "@tanstack/ai";
import { createAnthropicChat } from "@tanstack/ai-anthropic";
import { createGeminiChat } from "@tanstack/ai-gemini";
import { createGrokText } from "@tanstack/ai-grok";
import { createGroqText } from "@tanstack/ai-groq";
import { createMistralText } from "@tanstack/ai-mistral";
import { createOpenaiChat } from "@tanstack/ai-openai";
import { openaiCompatibleText } from "@tanstack/ai-openai/compatible";
import type {
	AiAbility,
	AiProviderType,
	ConnectedModel,
	ConnectionFor,
	ModelChoice,
} from "#/lib/schemas/ai-provider";
import { internal } from "../../_generated/api";
import type { WorkspaceActionCtx } from "../context";
import { openConnection } from "./connections";
import { OpenRouterAdapter } from "./openrouter";

type Connection<Type extends AiProviderType> = ConnectionFor<Type> & {
	model: string;
	abilities: AiAbility[];
};

/** The packages list only the models they know, but people may pick newer ones. */
const known = <Model extends string>(model: string) => model as Model;

const compatible = ({
	model,
	baseUrl,
	apiKey = "none",
}: Connection<"ollama" | "openaiCompatible">) =>
	openaiCompatibleText(model, {
		baseURL: baseUrl,
		apiKey,
		// Another address could be one that isn't allowed, and would get the key.
		fetchOptions: { redirect: "manual" },
	});

const createAdapter: {
	[Type in AiProviderType]: (connection: Connection<Type>) => AnyTextAdapter;
} = {
	openai: ({ model, apiKey }) => createOpenaiChat(known(model), apiKey),
	anthropic: ({ model, apiKey }) => createAnthropicChat(known(model), apiKey),
	gemini: ({ model, apiKey }) => createGeminiChat(known(model), apiKey),
	mistral: ({ model, apiKey }) => createMistralText(known(model), apiKey),
	groq: ({ model, apiKey }) => createGroqText(known(model), apiKey),
	grok: ({ model, apiKey }) => createGrokText(known(model), apiKey),
	openrouter: ({ model, apiKey, abilities }) =>
		new OpenRouterAdapter(model, {
			apiKey,
			readsPdfs: abilities.includes("pdfs"),
		}),
	ollama: compatible,
	openaiCompatible: compatible,
};

/** For `chat()`, from a model that the workspace has picked. */
export async function adapterFor(
	ctx: WorkspaceActionCtx,
	{ providerId, model }: ModelChoice,
): Promise<AnyTextAdapter> {
	const workspaceId = ctx.workspace._id;
	const saved: ConnectedModel = await ctx.runQuery(
		internal.aiProviders.getModel,
		{ workspaceId, providerId, model },
	);
	const connection = await openConnection(workspaceId, saved.connection);
	const { abilities } = saved.model;
	return createAdapter[connection.type]({
		...connection,
		model,
		abilities,
	} as never);
}
