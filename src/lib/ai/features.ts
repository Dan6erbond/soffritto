import type {
	AiFeature,
	AiModelKind,
	ListedAiProvider,
	ModelChoice,
} from "../schemas/ai-provider";

/** What each feature needs, and whether people can pick among several models. */
export const aiFeatures: Record<
	AiFeature,
	{ kind: AiModelKind; hasModelMenu: boolean }
> = {
	chat: { kind: "text", hasModelMenu: true },
	recipeImport: { kind: "text", hasModelMenu: false },
	suggestions: { kind: "text", hasModelMenu: false },
	transcription: { kind: "transcription", hasModelMenu: false },
};

/** Every connected model that a feature could use. */
export const modelsFor = (
	providers: readonly Pick<ListedAiProvider, "_id" | "models">[],
	feature: AiFeature,
): ModelChoice[] =>
	providers.flatMap(({ _id, models }) =>
		models
			.filter(({ kind }) => kind === aiFeatures[feature].kind)
			.map(({ id }) => ({ providerId: _id, model: id })),
	);

export const isSameModel = (a: ModelChoice, b: ModelChoice) =>
	a.providerId === b.providerId && a.model === b.model;

export const hasModel = (models: readonly ModelChoice[], choice: ModelChoice) =>
	models.some((model) => isSameModel(model, choice));
