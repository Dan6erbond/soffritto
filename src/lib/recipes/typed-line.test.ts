import { describe, expect, it } from "vitest";
import type { MatchedIngredient } from "#/lib/schemas/ingredient";
import { readLine } from "./read-line";
import { newInLine, typedLine } from "./typed-line";

const garlic = {
	_id: "garlic",
	name: { en: "Garlic", de: "Knoblauch" },
	measures: [{ id: "c1", name: { de: "Zehe" } }],
} as unknown as MatchedIngredient;

const options = { id: "1", language: "de" } as const;

describe("typedLine", () => {
	it("makes a new ingredient of what isn't known", () => {
		const line = typedLine(readLine("2 EL olivenöl, kalt gepresst"), options);
		expect(line).toMatchObject({
			ingredient: { id: undefined, name: { de: "Olivenöl" } },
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
			ingredient: { id: "garlic" },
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
});
