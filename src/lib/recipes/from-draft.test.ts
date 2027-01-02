import { describe, expect, it } from "vitest";
import type { MatchedFood } from "#/lib/schemas/ingredient";
import type { RecipeDraft } from "#/lib/schemas/recipe-draft";
import { recipeFormSchema } from "#/lib/schemas/recipe-form";
import { richTextToPlain } from "#/lib/schemas/rich-text";
import {
	type KnownNames,
	namesInLines,
	readDraftLines,
	recipeFromDraft,
	switchVersion,
} from "./from-draft";
import type { MatchedItem } from "./typed-line";

const pancakes: RecipeDraft = {
	language: "en",
	measureRegion: "us",
	title: "Pancakes",
	servings: 4,
	lines: [
		{ text: "2 cups all-purpose flour" },
		{ text: "1 1/2 cups milk" },
		{ text: "4 oz butter, melted" },
		{ text: "Maple syrup", group: "To serve:" },
	],
	steps: [
		{ text: "Heat the oven to 200°F. Whisk the flour and the milk." },
		{ text: "Add half of the butter. Let it rest for 30 minutes." },
		{ text: "Fry them in the rest of the butter for 3 minutes." },
	],
	minutes: { prep: 10, cook: 20, total: 60 },
	source: { url: "https://example.com/pancakes" },
};

const milk = {
	kind: "ingredient",
	_id: "milk",
	name: { en: "Milk", de: "Milch" },
	gramsPerMl: 1.03,
} satisfies MatchedItem;
const flour: MatchedFood = {
	name: { en: "Flour", de: "Mehl" },
	category: "baking",
	gramsPerMl: 0.53,
};

function fill(
	draft: RecipeDraft,
	{
		items = {},
		foods = {},
		region = "metric",
	}: {
		items?: Record<string, MatchedItem>;
		foods?: Record<string, MatchedFood>;
		region?: "metric" | "us";
	} = {},
) {
	const known: KnownNames = {
		items: new Map(Object.entries(items)),
		foods: new Map(Object.entries(foods)),
	};
	return recipeFromDraft(draft, readDraftLines(draft), known, {
		language: draft.language ?? "en",
		measureRegion: region,
	});
}

/** What the form would hand in. */
const saved = ({ values }: ReturnType<typeof fill>) =>
	recipeFormSchema.parse({
		tags: [],
		yield: { value: "", unit: "ml" },
		...values,
	});

const known = { items: { milk }, foods: { flour } };

describe("the ingredients", () => {
	it("looks for shorter names too", () => {
		expect(namesInLines(readDraftLines(pancakes))).toEqual([
			"all-purpose flour",
			"flour",
			"milk",
			"butter",
			"Maple syrup",
		]);
	});

	it("takes what is known, and asks to check a guess", () => {
		const { lines } = fill(pancakes, known).values;
		expect(lines[0]).toMatchObject({
			item: { id: undefined, name: flour.name, category: "baking" },
			note: { en: "all-purpose" },
			check: "2 cups all-purpose flour",
		});
		expect(lines[1]).toMatchObject({ item: { id: "milk" }, check: undefined });
		expect(lines[3]).toMatchObject({
			item: { id: undefined, name: { en: "Maple syrup" }, category: "other" },
			note: { en: "To serve" },
			check: undefined,
		});
	});

	it("reads German descriptions", () => {
		const draft: RecipeDraft = {
			...pancakes,
			language: "de",
			measureRegion: "metric",
			lines: [{ text: "1 kg festkochende Kartoffeln" }],
			steps: [],
		};
		const potatoes = { ...milk, _id: "potatoes", name: { de: "Kartoffel" } };
		const { values } = fill(draft, { items: { Kartoffeln: potatoes } });
		expect(values.lines[0]).toMatchObject({
			item: { id: "potatoes" },
			note: { de: "festkochende" },
			check: "1 kg festkochende Kartoffeln",
		});
	});
});

describe("the steps", () => {
	it("use nothing that the page doesn't assign itself", () => {
		const { steps } = saved(fill(pancakes, known));
		expect(steps.flatMap(({ uses = [] }) => uses)).toEqual([]);
	});

	it("use what the page assigns", () => {
		const uses = [
			[{ line: 0 }, { line: 1 }],
			[{ line: 2, share: 0.5 }],
			[{ line: 2 }, { line: 9 }],
		];
		const { lines, steps } = saved(
			fill(
				{
					...pancakes,
					steps: pancakes.steps.map((step, index) => ({
						...step,
						uses: uses[index],
					})),
				},
				known,
			),
		);
		const used = steps.map(({ uses = [] }) =>
			uses.map(({ lineId, amount }) => [
				lines.findIndex(({ id }) => id === lineId),
				amount?.value,
			]),
		);
		expect(used).toEqual([
			[
				[0, undefined],
				[1, undefined],
			],
			[[2, 57.5]],
			[[2, undefined]],
		]);
	});

	it("share the time of the page with what is left besides them", () => {
		const { steps, extraMinutes } = saved(fill(pancakes));
		expect(steps.map(({ kind, minutes }) => [kind, minutes])).toEqual([
			[undefined, undefined],
			["rest", 30],
			["cook", 3],
		]);
		expect(extraMinutes).toEqual({ prep: 10, cook: 17 });
	});

	it("add nothing if they take longer than the page says", () => {
		const draft = { ...pancakes, minutes: { total: 25 } };
		expect(saved(fill(draft)).extraMinutes).toBeUndefined();
	});
});

describe("the units", () => {
	it("become the ones of the workspace, next to the original", () => {
		const { values, versions, temperatures } = fill(pancakes, known);
		const amounts = (lines = values.lines) =>
			lines.map(({ amount }) => `${amount.value} ${amount.unit}`);
		expect(amounts()).toEqual(["250 g", "355 ml", "115 g", " g"]);
		expect(amounts(versions?.original.lines)).toEqual([
			"2 cup",
			"1.5 cup",
			"4 oz",
			" g",
		]);
		expect(temperatures).toEqual([{ before: "200°F", after: "90 °C" }]);
		const [step] = saved({ values, temperatures }).steps;
		expect(richTextToPlain(step.text.en)).toContain("oven to 90 °C.");
	});

	it("take the grams that the page says itself", () => {
		const { values, versions } = fill({
			...pancakes,
			lines: [{ text: "2 cups (240g) flour, sifted" }],
		});
		expect(values.lines[0]).toMatchObject({
			amount: { value: "240", unit: "g" },
			note: { en: "sifted" },
		});
		if (!versions) throw new Error("Nothing to switch");
		const { converted, original } = versions;
		const [line] = switchVersion(values, converted, original).lines;
		expect(line).toMatchObject({
			amount: { value: "2", unit: "cup" },
			note: { en: "240g, sifted" },
		});
	});

	it("switch only where nobody has changed anything", () => {
		const { values, versions } = fill(pancakes, known);
		if (!versions) throw new Error("Nothing to switch");
		const [flourLine, ...others] = values.lines;
		const edited = {
			lines: [{ ...flourLine, amount: { value: "300", unit: "g" } }, ...others],
			steps: values.steps.slice(1),
		};
		const { converted, original } = versions;
		const switched = switchVersion(edited, converted, original);
		expect(switched.lines.map(({ amount }) => amount.unit)).toEqual([
			"g",
			"cup",
			"oz",
			"g",
		]);
		expect(switched.steps).toEqual(original.steps.slice(1));
		expect(switchVersion(switched, original, converted)).toEqual(edited);
	});

	it("stay where the recipe is from", () => {
		const { values, versions } = fill(pancakes, { region: "us" });
		expect(versions).toBeUndefined();
		expect(values.lines[0].amount).toEqual({ value: "2", unit: "cup" });
	});
});

it("leaves the portions open if the page doesn't say them", () => {
	const { values } = fill({ ...pancakes, servings: undefined });
	expect(values.servings).toBe("");
	expect(values.source).toEqual({ url: "https://example.com/pancakes" });
});
