import { describe, expect, test } from "vitest";
import type { MatchedIngredient } from "#/lib/schemas/ingredient";
import { richTextToPlain } from "#/lib/schemas/rich-text";
import { readDraftLines, recipeFromDraft } from "./from-draft";
import { parsePartialDraft } from "./partial-draft";

describe("parsePartialDraft", () => {
	test("returns undefined until usable fields arrive", () => {
		expect(parsePartialDraft("")).toBeUndefined();
		expect(parsePartialDraft("thinking...")).toBeUndefined();
		expect(parsePartialDraft("{")).toBeUndefined();
	});

	test("reads title, ingredients, and steps as JSON streams in", () => {
		const step1 = parsePartialDraft('{"language":"en","title":"Tomato Soup"');
		expect(step1).toMatchObject({
			language: "en",
			title: "Tomato Soup",
			lines: [],
			steps: [],
		});

		const step2 = parsePartialDraft(
			'{"language":"en","title":"Tomato Soup","servings":4,"lines":[{"text":"500 g tomatoes"},{"text":"1 onion"',
		);
		expect(step2?.servings).toBe(4);
		expect(step2?.lines).toEqual([
			{ text: "500 g tomatoes" },
			{ text: "1 onion" },
		]);

		const step3 = parsePartialDraft(
			'{"language":"en","title":"Tomato Soup","lines":[{"text":"500 g tomatoes"}],"steps":[{"text":"Chop **tomatoes**."}]}',
		);
		expect(step3?.steps).toEqual([{ text: "Chop **tomatoes**." }]);
	});
});

describe("recipeFromDraft AI enhancements", () => {
	test("uses AI-picked ingredientId, marks unclear amounts with Check, preserves IDs, and parses markdown", () => {
		const ingId = "ing_1" as MatchedIngredient["_id"];
		const draft = {
			language: "en" as const,
			title: "Soup",
			description: "Simple **tomato** soup.",
			lines: [
				{ text: "2 onions, diced", ingredientId: ingId },
				{ text: "some olive oil", unclear: true },
			],
			steps: [{ text: "Cook **gently**.\n\n- Stir well" }],
			minutes: {},
		};
		const lines = readDraftLines(draft, ["line-a", "line-b"]);
		expect(lines.map(({ id }) => id)).toEqual(["line-a", "line-b"]);

		const byId = new Map([
			[
				ingId,
				{
					_id: ingId,
					name: { en: "Yellow Onion" },
					gramsPerMl: undefined,
					measures: undefined,
				},
			],
		]);
		const imported = recipeFromDraft(
			draft,
			lines,
			{ items: new Map(), foods: new Map(), byId },
			{
				language: "en",
				measureRegion: "metric",
				format: "markdown",
				existingStepIds: ["step-a"],
			},
		);

		expect(imported.values.lines[0].id).toBe("line-a");
		expect(imported.values.lines[0].item.id).toBe("ing_1");
		expect(imported.values.lines[0].item.name).toEqual({ en: "Yellow Onion" });

		// Unclear amount stays empty and gets the Check badge with original text.
		expect(imported.values.lines[1].amount.value).toBe("");
		expect(imported.values.lines[1].check).toBe("some olive oil");

		// Step keeps its ID and preserves markdown formatting.
		expect(imported.values.steps[0].id).toBe("step-a");
		expect(
			richTextToPlain(JSON.stringify(imported.values.steps[0].text?.en)),
		).toContain("Cook gently.");
		expect(
			richTextToPlain(JSON.stringify(imported.values.description?.en)),
		).toBe("Simple tomato soup.");
	});
});
