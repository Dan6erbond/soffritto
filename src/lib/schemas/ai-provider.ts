import { z } from "zod";
import { auditableSchema } from "./common/auditable";
import { idField } from "./common/id";
import { updateSchemaOf } from "./common/update";
import { validationKey } from "./common/validation";
import { attachmentTypeSchema } from "./file";

/** What the app uses AI for. Each is off until the workspace picks a model for it. */
export const aiFeatureSchema = z.enum([
	"chat",
	"recipeImport",
	"suggestions",
	"transcription",
]);
export type AiFeature = z.infer<typeof aiFeatureSchema>;

/** What goes in and out of a model. */
export const aiModelKindSchema = z.enum(["text", "transcription"]);
export type AiModelKind = z.infer<typeof aiModelKindSchema>;

/** What a model can do next to reading and writing text. */
export const aiAbilitySchema = z.enum(["photos", "pdfs", "tools", "search"]);
export type AiAbility = z.infer<typeof aiAbilitySchema>;

const modelFieldsSchema = z.object({
	/** The provider's own name for it. */
	id: z.string().trim().min(1, validationKey("required")).max(200),
	kind: aiModelKindSchema,
	/** How many tokens it can take in. A long chat is shortened to fit. */
	contextWindow: z
		.number()
		.int(validationKey("number_invalid"))
		.positive(validationKey("number_invalid"))
		.optional(),
	abilities: z.array(aiAbilitySchema),
});

const hasContextWindow = ({
	kind,
	contextWindow,
}: Pick<z.output<typeof modelFieldsSchema>, "kind" | "contextWindow">) =>
	// Only recordings have no length in tokens.
	contextWindow !== undefined || kind === "transcription";

const contextWindowMissing = {
	path: ["contextWindow"],
	error: validationKey("ai_context_window_missing"),
};

export const aiModelSchema = modelFieldsSchema.refine(
	hasContextWindow,
	contextWindowMissing,
);
export type AiModel = z.infer<typeof aiModelSchema>;

/** A model as its provider lists it. What the provider doesn't report is missing. */
export const availableModelSchema = modelFieldsSchema
	.pick({ id: true, kind: true })
	.extend({
		contextWindow: modelFieldsSchema.shape.contextWindow,
		abilities: modelFieldsSchema.shape.abilities.optional(),
	});
export type AvailableModel = z.infer<typeof availableModelSchema>;

/** Their address is known, so they need only a key. */
const hostedTypeSchema = z.enum([
	"openrouter",
	"openai",
	"anthropic",
	"gemini",
	"mistral",
	"groq",
	"grok",
]);
/** Servers that people run themselves or name by their address. */
const ownServerTypeSchema = z.enum(["ollama", "openaiCompatible"]);

export const aiProviderTypeSchema = z.enum([
	...hostedTypeSchema.options,
	...ownServerTypeSchema.options,
]);
export type AiProviderType = z.infer<typeof aiProviderTypeSchema>;

export const isOwnServer = (type: AiProviderType) =>
	ownServerTypeSchema.safeParse(type).success;

const keySchema = z
	.string(validationKey("required"))
	.trim()
	.min(1, validationKey("required"))
	.max(1000, validationKey("text_too_long"));

const hostedSchema = z.object({ type: hostedTypeSchema });
const ownServerSchema = z.object({
	type: ownServerTypeSchema,
	baseUrl: z
		.url({
			protocol: /^https?$/,
			error: validationKey("url_invalid"),
		})
		.transform((url) => url.replace(/\/+$/, "")),
});

/** How to reach a provider, with the key as someone typed it. Never stored. */
export const aiConnectionSchema = z.discriminatedUnion("type", [
	hostedSchema.extend({ apiKey: keySchema }),
	ownServerSchema.extend({ apiKey: keySchema.optional() }),
]);
export type AiConnection = z.infer<typeof aiConnectionSchema>;
/** The connection for one type. `Extract` finds none, because several types share one. */
export type ConnectionFor<
	Type extends AiProviderType,
	Connection extends AiConnection = AiConnection,
> = Connection extends unknown
	? Type extends Connection["type"]
		? Connection
		: never
	: never;

const encryptedKeySchema = z.object({
	encryptedKey: z.string(),
	/** The end of the key, to tell two of them apart. */
	keyHint: z.string(),
});
const savedHostedSchema = hostedSchema.extend(encryptedKeySchema.shape);
const savedOwnServerSchema = z
	.object({ type: ownServerTypeSchema, baseUrl: z.string() })
	.extend(encryptedKeySchema.partial().shape);

/** The same as it's stored. Only an action can open the key. */
export const savedConnectionSchema = z.discriminatedUnion("type", [
	savedHostedSchema,
	savedOwnServerSchema,
]);
export type SavedConnection = z.infer<typeof savedConnectionSchema>;

/** What it takes to call a model. */
export const connectedModelSchema = z.object({
	connection: savedConnectionSchema,
	model: aiModelSchema,
});
export type ConnectedModel = z.infer<typeof connectedModelSchema>;

const providerFieldsSchema = z.object({
	/** Tells two of the same type apart, such as "Home server". */
	name: z
		.string()
		.trim()
		.min(1, validationKey("required"))
		.max(50, validationKey("text_too_long")),
	models: z
		.array(aiModelSchema)
		.min(1, validationKey("ai_models_missing"))
		.max(50, validationKey("ai_models_too_many")),
});

const providerRecordSchema = auditableSchema
	.extend(providerFieldsSchema.shape)
	.extend({
		workspaceId: idField("workspaces"),
		/** When the provider last took the key. Missing if it couldn't be checked. */
		verifiedAt: z.number().optional(),
	});

/** An AI provider that a workspace has connected. */
export const aiProviderSchema = z.discriminatedUnion("type", [
	providerRecordSchema.extend(savedHostedSchema.shape),
	providerRecordSchema.extend(savedOwnServerSchema.shape),
]);

export const createAiProviderSchema = providerFieldsSchema.extend({
	connection: aiConnectionSchema,
});
export const updateAiProviderSchema = updateSchemaOf(providerFieldsSchema);

/** A provider as its owners see it, without the key. */
export const listedAiProviderSchema = providerFieldsSchema.extend({
	_id: idField("aiProviders"),
	type: aiProviderTypeSchema,
	baseUrl: z.string().optional(),
	keyHint: z.string().optional(),
	verifiedAt: z.number().optional(),
});
export type ListedAiProvider = z.infer<typeof listedAiProviderSchema>;

export const modelChoiceSchema = z.object({
	providerId: idField("aiProviders"),
	model: z.string(),
});
export type ModelChoice = z.infer<typeof modelChoiceSchema>;

/** A model for people to pick, with the name of its provider. */
export const offeredModelSchema = modelChoiceSchema.extend({
	provider: z.string(),
	/** The files that it can read. */
	readable: attachmentTypeSchema.array(),
});
export type OfferedModel = z.infer<typeof offeredModelSchema>;

/** The features that are on. An object each, so that they can get more settings. */
export const aiFeaturesSchema = z.partialRecord(
	aiFeatureSchema,
	z.object({
		/** The first one is used unless someone picks another. */
		models: z.array(modelChoiceSchema).min(1).max(20),
	}),
);
export type AiFeatures = z.infer<typeof aiFeaturesSchema>;

/** For the form only: an empty field counts as missing. */
export const aiConnectionInput = z
	.object({
		type: aiProviderTypeSchema,
		baseUrl: z.string(),
		apiKey: z.string(),
	})
	.transform(
		({ type, baseUrl, apiKey }) =>
			({
				type,
				baseUrl: baseUrl.trim(),
				apiKey: apiKey.trim() || undefined,
			}) as z.input<typeof aiConnectionSchema>,
	)
	.pipe(aiConnectionSchema);

/** Takes "128,000" as well as "128.000", because it's never a fraction. */
const tokensInput = z.codec(
	z.string(),
	z.number(validationKey("number_invalid")).optional(),
	{
		decode: (text) => {
			const digits = text.replace(/[\s.,'’]/g, "");
			if (!digits) return undefined;
			return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
		},
		encode: (tokens) => (tokens === undefined ? "" : String(tokens)),
	},
);

export const aiModelsFormSchema = providerFieldsSchema.extend({
	models: z
		.array(
			modelFieldsSchema
				.extend({ contextWindow: tokensInput.optional() })
				.refine(hasContextWindow, contextWindowMissing),
		)
		.min(1, validationKey("ai_models_missing"))
		.max(50, validationKey("ai_models_too_many")),
});
export type AiModelInput = z.input<typeof aiModelsFormSchema>["models"][number];
