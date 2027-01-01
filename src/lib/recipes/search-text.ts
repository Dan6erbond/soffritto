import { type FoodNames, foodSearchText } from "#/lib/food";
import type { Localized } from "#/lib/schemas/common/localized";
import type { RecipeStep } from "#/lib/schemas/recipe";
import { richTextToPlain } from "#/lib/schemas/rich-text";

/** What people find a recipe by. */
export function recipeSearchText({
	title,
	description = {},
	steps,
	tags,
	ingredients,
	recipes,
}: {
	title: Localized<string>;
	description?: Localized<string>;
	steps: Pick<RecipeStep, "title" | "text">[];
	tags: { name: string }[];
	ingredients: FoodNames[];
	/** Those that it is made of. */
	recipes: { title: Localized<string> }[];
}) {
	return [
		...Object.values(title),
		...tags.map(({ name }) => name),
		...ingredients.map(foodSearchText),
		...recipes.flatMap(({ title }) => Object.values(title)),
		...Object.values(description).map(richTextToPlain),
		...steps.flatMap(({ title = {}, text }) => [
			...Object.values(title),
			...Object.values(text).map(richTextToPlain),
		]),
	].join("\n");
}
