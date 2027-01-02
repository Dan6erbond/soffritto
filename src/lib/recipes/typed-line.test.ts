import { describe, expect, it } from "vitest";
import { recipeAsFood } from "./as-food";
import { readLine } from "./read-line";
import { type MatchedItem, newInLine, typedLine } from "./typed-line";

const garlic = {
	kind: "ingredient",
	_id: "garlic",
	name: { en: "Garlic", de: "Knoblauch" },
	measures: [{ id: "c1", name: { de: "Zehe" } }],
} as unknown as MatchedItem;

const options = { id: "1", language: "de" } as const;

describe("typedLine", () => {
	it("makes a new ingredient of what isn't known", () => {
		const line = typedLine(readLine("2 EL olivenöl, kalt gepresst"), options);
		expect(line).toMatchObject({
			item: { id: undefined, name: { de: "Olivenöl" } },
			amount: { value: "2", unit: "tbsp" },
			note: { de: "kalt gepresst" },
		});
		expect(newInLine(line).ingredient).toEqual({ de: "Olivenöl" });
	});

	it("counts in the measure that the ingredient has", () => {
		const line = typedLine(readLine("2 Knoblauchzehen"), {
			...options,
			matches: { split: garlic },
		});
		expect(line).toMatchObject({
			item: { id: "garlic" },
			amount: { value: "2", unit: "measure:c1" },
		});
		expect(newInLine(line)).toEqual({
			ingredient: undefined,
			measure: undefined,
		});
	});

	it("adds a measure that the ingredient doesn't have", () => {
		const line = typedLine(readLine("1 Knolle Knoblauch"), {
			...options,
			matches: { whole: garlic },
		});
		expect(line.amount.unit).toBe("measure:new");
		expect(newInLine(line).measure).toEqual({ en: "Bulb", de: "Knolle" });
	});

	it("keeps a food that is called like a part of another", () => {
		const cloves = { ...garlic, name: { de: "Knoblauchzehen" } };
		const line = typedLine(readLine("2 Knoblauchzehen"), {
			...options,
			matches: { whole: cloves, split: garlic },
		});
		expect(line.amount.unit).toBe("piece");
	});

	it("counts recipes in portions, unless they make pieces", () => {
		const recipe = (unit: "ml" | "piece"): MatchedItem => ({
			kind: "recipe",
			_id: "r",
			...recipeAsFood({
				name: { en: "Buns" },
				servings: 4,
				yield: { value: 8, unit },
			}),
		});
		const unitIn = (text: string, unit: "ml" | "piece") =>
			typedLine(readLine(text), {
				...options,
				matches: { whole: recipe(unit) },
			}).amount.unit;
		expect(unitIn("2 buns", "piece")).toBe("piece");
		expect(unitIn("2 buns", "ml")).toBe("measure:portion");
		expect(unitIn("buns", "ml")).toBe("measure:portion");
		expect(unitIn("2 servings buns", "piece")).toBe("measure:portion");
		expect(unitIn("2 jars buns", "ml")).toBe("measure:portion");
		expect(unitIn("200 ml buns", "ml")).toBe("ml");
	});
});
