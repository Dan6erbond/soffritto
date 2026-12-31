import { expect, it } from "vitest";
import { suggestUses } from "./suggest-uses";

const usesOf = (text: string, names: string[]) =>
	suggestUses(
		[text],
		names.map((name) => ({ id: name, names: [name] })),
	)[0].map(({ lineId, isHalf }) => (isHalf ? `half ${lineId}` : lineId));

it.each([
	["Fry the onion in olive oil.", ["onions", "olive oil"]],
	["Fry the onion in oil.", ["onions", "olive oil"]],
	["Mit dem Mehl und der Hälfte der Eier verrühren", ["Weizenmehl", "half Ei"]],
	["Den Reis kochen.", ["Reis"]],
])("%s", (text, expected) => {
	const names = ["onions", "olive oil", "Weizenmehl", "Ei", "Reis"];
	expect(usesOf(text, names)).toEqual(expected);
});

it.each([
	["Mix 100 g of the flour with 2 eggs.", { value: 100, unit: "g" }],
	["100g flour in die Schüssel geben", { value: 100, unit: "g" }],
	["Add 1½ cups flour.", { value: 1.5, unit: "cup" }],
	["Add 2 tbsp oil and flour.", undefined],
	["Wait 5 minutes. Flour the board.", undefined],
	["Add 2-3 flour.", undefined],
])("reads the amount in: %s", (text, amount) => {
	const lines = [{ id: "flour", names: ["flour"] }];
	expect(suggestUses([text], lines)[0][0].amount).toEqual(amount);
});

it("suggests nothing if a name could mean two", () => {
	expect(usesOf("Heat the oil.", ["olive oil", "sesame oil"])).toEqual([]);
	expect(usesOf("Add the pepper.", ["pepper", "bell pepper"])).toEqual([
		"pepper",
	]);
});

it("knows what the other ingredients are", () => {
	const lines = ["rice", "salt", "peas"].map((id) => ({ id, names: [id] }));
	const texts = ["Boil the rice.", "Add the remaining ingredients."];
	expect(
		suggestUses(texts, lines).map((uses) => uses.map(({ lineId }) => lineId)),
	).toEqual([["rice"], ["salt", "peas"]]);
});
