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
