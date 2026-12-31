import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import type { AiAbility, AiTask } from "../schemas/ai-provider";

export const aiTaskLabels: Record<AiTask, () => string> = {
	chat: m.ai_task_chat,
	recipeImport: m.ai_task_recipe_import,
	suggestions: m.ai_task_suggestions,
	transcription: m.ai_task_transcription,
};

export const aiTaskIcons: Record<AiTask, IconName> = {
	chat: "message-circle",
	recipeImport: "scan-text",
	suggestions: "wand-sparkles",
	transcription: "mic",
};

export const aiAbilityLabels: Record<AiAbility, () => string> = {
	photos: m.ai_ability_photos,
	pdfs: m.ai_ability_pdfs,
	tools: m.ai_ability_tools,
};

export const aiAbilityIcons: Record<AiAbility, IconName> = {
	photos: "image",
	pdfs: "file-text",
	tools: "wrench",
};
