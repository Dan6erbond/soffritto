import { expect, it } from "vitest";
import type { ShownRecipe } from "./recipe";
import { recipeFormSchema, recipeInputOf } from "./recipe-form";
import { plainToRichText } from "./rich-text";

const text = JSON.stringify(plainToRichText("Fry it."));

const recipe = {
	_id: "r1",
	_creationTime: 1,
	updatedAt: 1,
	title: { en: "Pancakes", de: "Pfannkuchen" },
	servings: 1.5,
	lines: [
		{
			id: "l1",
			item: { ingredientId: "i1" },
			amount: { value: 200, unit: "g" },
			note: { en: "sifted" },
			isOptional: false,
		},
		{
			id: "l2",
			item: { ingredientId: "i1" },
			amount: { value: 2, measureId: "m1" },
			isOptional: true,
		},
		{ id: "l3", item: { ingredientId: "i1" }, isOptional: false },
		{
			id: "l4",
			item: { recipeId: "r2" },
			amount: { value: 1, measureId: "portion" },
			isOptional: false,
		},
	],
	steps: [
		{ id: "s1", text: { en: text }, kind: "cook", minutes: 20 },
		{
			id: "s2",
			text: { en: text },
			uses: [
				{ id: "u1", lineId: "l1", amount: { value: 100, unit: "g" } },
				{ id: "u2", lineId: "l1", note: { en: "for later" } },
			],
		},
	],
	extraMinutes: { rest: 30 },
	source: { url: "https://example.com/" },
	tags: [{ _id: "t1", name: "Sweet" }],
	recipes: [{ _id: "r2", name: { en: "Syrup" }, servings: 2 }],
	sourceFiles: [
		{
			_id: "f1",
			name: "page.pdf",
			contentType: "application/pdf",
			url: "https://example.com/f1",
		},
	],
	ingredients: [{ _id: "i1", name: { en: "Flour" }, category: "other" }],
} as unknown as ShownRecipe;

it("fills the form with a recipe, and gets the same one back", () => {
	const input = recipeInputOf(recipe);
	expect(input.lines[0].item.name).toEqual({ en: "Flour" });
	expect(input.lines[3].item).toMatchObject({
		kind: "recipe",
		name: { en: "Syrup" },
	});
	const { tags, photo, sourceFiles, ...saved } = recipeFormSchema.parse(input);
	expect(tags).toEqual(["Sweet"]);
	expect(sourceFiles).toEqual([{ fileId: "f1" }]);
	expect(saved.lines).toEqual(recipe.lines);
	expect(saved.extraMinutes).toEqual(recipe.extraMinutes);
	// The parts of a formatted text come back in another order.
	expect(recipeInputOf({ ...recipe, ...saved } as ShownRecipe)).toEqual(input);
});

it("leaves out a step that nothing was written in", () => {
	const input = recipeInputOf(recipe);
	const empty = { id: "s3", minutes: "" };
	const steps = [...input.steps, empty];
	expect(recipeFormSchema.parse({ ...input, steps }).steps).toHaveLength(2);
	const timed = [{ ...empty, minutes: "5" }];
	expect(
		recipeFormSchema.safeParse({ ...input, steps: timed }).error?.issues,
	).toMatchObject([{ path: ["steps", 0, "text"], message: "required" }]);
});
