import { m } from "#/paraglide/messages";
import type { RecipeContent } from "./schemas/recipe";

export const recipeFieldLabels: Record<keyof RecipeContent, () => string> = {
	title: m.recipe_title,
	description: m.recipe_description,
	servings: m.recipe_servings,
	yield: m.recipe_yield,
	lines: m.recipe_ingredients,
	steps: m.recipe_steps,
	extraMinutes: m.recipe_time,
	source: m.recipe_source,
	tagIds: m.recipe_tags,
	photoId: m.photo,
	sourceFileIds: m.recipe_source_files,
};
