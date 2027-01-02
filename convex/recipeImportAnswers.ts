import { z } from "zod";
import { chatRunIdSchema } from "#/lib/schemas/chat";
import { aiRecipeDraftSchema } from "#/lib/schemas/recipe-draft";
import { extractIntoSchema } from "./lib/ai/extract";
import { recipeImportPrompt } from "./lib/ai/prompts/recipe_import";
import { ingredientTools } from "./lib/ai/tools/ingredients";
import { tagTools } from "./lib/ai/tools/tags";
import { workspaceAction } from "./lib/functions";

const importTools = [
	...ingredientTools.filter(
		({ definition }) => definition.name === "find_ingredients",
	),
	...tagTools,
];

/**
 * Extracts a recipe draft from the import's text or attached files. Alone in its file
 * so the AI SDKs only load for actions that need them.
 */
export const run = workspaceAction({
	args: chatRunIdSchema,
	returns: z.null(),
	handler: async (ctx, { runId }): Promise<null> => {
		await extractIntoSchema(ctx, {
			runId,
			outputSchema: aiRecipeDraftSchema,
			systemPrompts: [recipeImportPrompt],
			tools: importTools,
		});
		return null;
	},
});
