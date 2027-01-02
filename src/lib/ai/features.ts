import type {
	AiFeature,
	AiModelKind,
	AiProviderType,
	ConnectedModel,
	ListedAiProvider,
	ModelChoice,
	OfferedModel,
} from "../schemas/ai-provider";
import { type AttachmentType, PDF, photoTypeSchema } from "../schemas/file";
import { aiProviders } from "./providers";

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

/** Their adapters send PDFs only through an API that these servers mostly lack. */
const withoutPdfs: readonly AiProviderType[] = [
	"groq",
	"ollama",
	"openaiCompatible",
];

/** The files that a model reads, itself or as text from its provider. */
export function readableTypes(
	type: AiProviderType,
	{ abilities }: Pick<ConnectedModel["model"], "abilities">,
): AttachmentType[] {
	const readsPdfs =
		aiProviders[type].convertsPdfs ||
		(abilities.includes("pdfs") && !withoutPdfs.includes(type));
	return [
		...(abilities.includes("photos") ? photoTypeSchema.options : []),
		...(readsPdfs ? [PDF] : []),
	] as AttachmentType[];
}

/** Every connected model that a feature could use. */
export const modelsFor = (
	providers: readonly Pick<
		ListedAiProvider,
		"_id" | "name" | "type" | "models"
	>[],
	feature: AiFeature,
): OfferedModel[] =>
	providers.flatMap(({ _id, name, type, models }) =>
		models
			.filter(({ kind }) => kind === aiFeatures[feature].kind)
			.map((model) => ({
				providerId: _id,
				model: model.id,
				provider: name,
				readable: readableTypes(type, model),
			})),
	);

export const isSameModel = (a: ModelChoice, b: ModelChoice) =>
	a.providerId === b.providerId && a.model === b.model;

export const hasModel = (models: readonly ModelChoice[], choice: ModelChoice) =>
	models.some((model) => isSameModel(model, choice));
