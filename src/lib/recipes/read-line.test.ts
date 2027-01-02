import { expect, test } from "vitest";
import { readLine } from "./read-line";

test.each([
	["2 onions, sliced", { value: 2 }, "onions", "sliced"],
	["2 EL Olivenöl", { value: 2, unit: "tbsp" }, "Olivenöl"],
	["2 el olivenöl", { value: 2, unit: "tbsp" }, "olivenöl"],
	["1½ TL Salz", { value: 1.5, unit: "tsp" }, "Salz"],
	["2 tbsp olive oil", { value: 2, unit: "tbsp" }, "olive oil"],
	["1 1/2 cups sugar", { value: 1.5, unit: "cup" }, "sugar"],
	["1,5 dl Milch", { value: 1.5, unit: "dl" }, "Milch"],
	["200g Mehl", { value: 200, unit: "g" }, "Mehl"],
	["1.500 g Kartoffeln", { value: 1500, unit: "g" }, "Kartoffeln"],
	["1 kg potatoes", { value: 1, unit: "kg" }, "potatoes"],
	["ca. 200 g Mehl", { value: 200, unit: "g" }, "Mehl"],
	["1 pint cream", { value: 2, unit: "cup" }, "cream"],
	["- 3 large eggs", { value: 3 }, "eggs", "large"],
	["2 große Zwiebeln, gehackt", { value: 2 }, "Zwiebeln", "große, gehackt"],
	["1-2 onions", { value: 1 }, "onions", "1–2"],
	["a pinch of salt", { value: 1, unit: "pinch" }, "salt"],
	["eine Prise Salz", { value: 1, unit: "pinch" }, "Salz"],
	["eine halbe Zwiebel", { value: 0.5 }, "Zwiebel"],
	["Salz nach Geschmack", undefined, "Salz", "nach Geschmack"],
	["Salt to taste", undefined, "Salt", "to taste"],
	["etwas Öl", undefined, "Öl", "etwas"],
	["2 cloves garlic", { value: 2, measure: "clove" }, "garlic"],
	["1 Bund Petersilie", { value: 1, measure: "bunch" }, "Petersilie"],
	["1 Dose (400 g) Tomaten", { value: 1, measure: "can" }, "Tomaten", "400 g"],
	["caster sugar", undefined, "caster sugar"],
	["2 oranges", { value: 2 }, "oranges"],
	["1 and 1/4 cups sugar", { value: 1.25, unit: "cup" }, "sugar"],
	["1 und ½ TL Salz", { value: 1.5, unit: "tsp" }, "Salz"],
	[
		"1 cup plus 2 tbsp flour",
		{ value: 1, unit: "cup" },
		"flour",
		"plus 2 tbsp",
	],
	[
		"1 tbsp oil plus a little extra for frying",
		{ value: 1, unit: "tbsp" },
		"oil",
		"plus a little extra for frying",
	],
	["Eis", undefined, "Eis"],
	["For the sauce:", undefined, "For the sauce:"],
	["2", undefined, "2"],
	["5 cm Ingwer", { value: 5 }, "cm Ingwer"],
])("reads %s", (typed, amount, name, note?: string) => {
	const { split: _split, ...line } = readLine(typed);
	expect(line).toEqual({ amount, name, note, isOptional: false });
});

test("offers to split a measure off a name", () => {
	const splitOf = (typed: string) => readLine(typed).split;
	const garlic = { name: "Knoblauch", measure: "clove" };
	expect(splitOf("2 Knoblauchzehen")).toEqual(garlic);
	expect(splitOf("1 Knoblauch-Zehe")).toEqual(garlic);
	expect(splitOf("2 garlic cloves")).toEqual({ ...garlic, name: "garlic" });
	expect(splitOf("2 bay leaves")).toBeUndefined();
	expect(splitOf("2 cloves")).toBeUndefined();
});

test("marks what is optional", () => {
	for (const typed of ["1 chili (optional)", "1 chili, optional"]) {
		expect(readLine(typed)).toMatchObject({ name: "chili", isOptional: true });
	}
});
