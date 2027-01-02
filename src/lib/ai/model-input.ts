import type {
	AiModelInput,
	AiProviderType,
	AvailableModel,
} from "../schemas/ai-provider";
import { aiProviders } from "./providers";

/** What the form starts with for a model, from what is known about it. */
export function modelInput(
	type: AiProviderType,
	{ id, contextWindow, abilities, kind }: AvailableModel,
): AiModelInput {
	const { suggested, usualAbilities } = aiProviders[type];
	const tokens =
		contextWindow ?? suggested.find((model) => model.id === id)?.contextWindow;
	return {
		id,
		kind,
		contextWindow: tokens?.toString(),
		abilities: kind === "transcription" ? [] : (abilities ?? usualAbilities),
	};
}

/** The models that a new connection starts with. */
export const suggestedModels = (
	type: AiProviderType,
	available: readonly AvailableModel[],
) =>
	aiProviders[type].suggested.flatMap(({ id }) => {
		const model = available.find((model) => model.id === id);
		return model ? [modelInput(type, model)] : [];
	});
