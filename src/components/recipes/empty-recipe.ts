import { generateId } from "#/lib/id";
import type { RecipeInput, StepInput } from "#/lib/schemas/recipe-form";

export const emptyStep = (text?: StepInput["text"]): StepInput => ({
	id: generateId(),
	title: undefined,
	text,
	kind: undefined,
	minutes: "",
});

/** What a new recipe starts with. Its first step is ready to type in. */
export const emptyRecipe = (): RecipeInput => ({
	title: undefined,
	description: undefined,
	photo: undefined,
	servings: "4",
	yield: { value: "", unit: "ml" },
	lines: [],
	steps: [emptyStep()],
	tags: [],
	extraMinutes: undefined,
	source: undefined,
	sourceFiles: undefined,
});

/** Only for the types of the parts of the form. */
export const recipeInput = {} as RecipeInput;
