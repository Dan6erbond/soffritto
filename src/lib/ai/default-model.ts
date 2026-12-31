import type {
	AiDefaults,
	AiTask,
	ListedAiProvider,
	ModelChoice,
} from "../schemas/ai-provider";

type Provider = Pick<ListedAiProvider, "_id" | "models">;

/** Every model that the workspace may use for a task. */
export const modelsFor = (
	providers: readonly Provider[],
	task: AiTask,
): ModelChoice[] =>
	providers.flatMap(({ _id, models }) =>
		models
			.filter(({ tasks }) => tasks.includes(task))
			.map(({ id }) => ({ providerId: _id, model: id })),
	);

export const isSameModel = (a: ModelChoice, b: ModelChoice) =>
	a.providerId === b.providerId && a.model === b.model;

/** The model that a task uses while nobody has chosen one: that of the chat, if it may. */
export function automaticModel(
	providers: readonly Provider[],
	defaults: AiDefaults,
	task: AiTask,
): ModelChoice | undefined {
	const allowed = modelsFor(providers, task);
	const { chat } = defaults;
	return (
		(chat && allowed.find((model) => isSameModel(model, chat))) ?? allowed[0]
	);
}

/** The model that a task uses. Undefined if the workspace has none for it. */
export const defaultModel = (
	providers: readonly Provider[],
	defaults: AiDefaults,
	task: AiTask,
) => defaults[task] ?? automaticModel(providers, defaults, task);
