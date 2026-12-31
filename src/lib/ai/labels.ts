import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { AiAbility, AiFeature, AiModelKind } from "../schemas/ai-provider";

export const aiFeatureLabels: Record<AiFeature, () => string> = {
	chat: m.ai_feature_chat,
	recipeImport: m.ai_feature_recipe_import,
	suggestions: m.ai_feature_suggestions,
	transcription: m.ai_feature_transcription,
};

export const aiFeatureIcons: Record<AiFeature, IconName> = {
	chat: "message-circle",
	recipeImport: "scan-text",
	suggestions: "wand-sparkles",
	transcription: "mic",
};

export const aiAbilityLabels: Record<AiAbility, () => string> = {
	photos: m.ai_ability_photos,
	pdfs: m.ai_ability_pdfs,
	tools: m.ai_ability_tools,
	search: m.ai_ability_search,
};

export const aiAbilityIcons: Record<AiAbility, IconName> = {
	photos: "image",
	pdfs: "file-text",
	tools: "wrench",
	search: "globe",
};

export const aiModelKindLabels: Record<AiModelKind, () => string> = {
	text: m.ai_model_kind_text,
	transcription: m.ai_model_kind_transcription,
};

export const aiModelKindIcons: Record<AiModelKind, IconName> = {
	text: "message-circle",
	transcription: "mic",
};
