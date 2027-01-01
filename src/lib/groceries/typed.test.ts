import { expect, test } from "vitest";
import { choicesFor } from "#/lib/groceries/choices";
import { withOwnAmounts } from "#/lib/groceries/needs";
import { readGrocery, readTag } from "#/lib/groceries/typed";
import type { PickedGrocery, ShownGrocery } from "#/lib/schemas/grocery";

const clove = {
	id: "clove",
	name: { en: "Clove" },
	amount: { value: 3, unit: "g" as const },
};

test.each([
	["500 g leek", "leek", { amount: { value: 500, unit: "g" }, details: [] }],
	["2 onions", "onions", { amount: { value: 2, unit: "piece" }, details: [] }],
	["milk, UHT", "milk", { details: ["UHT"] }],
	["Matches", "Matches", { details: [] }],
	["2 cans tomatoes", "tomatoes", { details: ["2 Cans"] }],
])("reads %s", (typed, name, wanted) => {
	const read = readGrocery(typed, "en");
	expect(read.name).toBe(name);
	expect(read.specifyFor({})).toEqual(wanted);
});

test("a tag is an amount only if it's nothing else", () => {
	const tag = (typed: string) => readTag(typed, [clove], "en");
	expect(tag("500 g").amount).toEqual({ value: 500, unit: "g" });
	expect(tag("1,5 l").amount).toEqual({ value: 1.5, unit: "l" });
	expect(tag("3").amount).toEqual({ value: 3, unit: "piece" });
	expect(tag("2 cloves").amount).toEqual({ value: 2, measureId: "clove" });
	for (const detail of ["UHT", "jug", "3.5% fat", "large"]) {
		expect(tag(detail)).toEqual({ details: [detail] });
	}
});

test("a thing comes with its cards, and once more with other details", () => {
	const milk = {
		item: { ingredientId: "milk" },
		name: { en: "Milk" },
		category: "dairy",
	} as unknown as PickedGrocery;
	const card = (...details: string[]) =>
		({ ...milk, clientId: details.join(), details }) as ShownGrocery;
	const offer = (typed: string, ...cards: ShownGrocery[]) =>
		choicesFor(
			readGrocery(typed, "en"),
			{ things: [milk], cards },
			({ name }) => name.en ?? "",
		).map(({ card, wanted }) => card?.details ?? wanted);

	expect(offer("milk", card("jug"), card("UHT"))).toEqual([
		{ details: [] },
		["jug"],
		["UHT"],
	]);
	expect(offer("milk", card("jug"), card())).toEqual([[], ["jug"]]);
	expect(offer("milk, uht", card("jug"), card("UHT"))).toEqual([
		["UHT"],
		["jug"],
	]);
	expect(offer("2 l milk", card())).toEqual([
		{ amount: { value: 2, unit: "l" }, details: [] },
		[],
	]);
});

test("changing the own amount keeps what a recipe asks for", () => {
	const recipe = { id: "a", recipeId: "soup" as never };
	const own = { id: "b", amount: { value: 1, unit: "l" as const } };
	const amount = { value: 2, unit: "l" as const };
	expect(withOwnAmounts([own, recipe], [amount])).toEqual([
		{ id: expect.any(String), amount },
		recipe,
	]);
	expect(withOwnAmounts([own], [])).toEqual([{ id: expect.any(String) }]);
});
