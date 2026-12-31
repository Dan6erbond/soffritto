import { expect, test } from "vitest";
import type { Amount } from "#/lib/schemas/common/amount";
import type { GroceryPart } from "#/lib/schemas/grocery";
import { totalOf } from "./total";

const juice = "juice" as GroceryPart["_id"];
const zest = "zest" as GroceryPart["_id"];
const parts = [
	{ _id: juice, gramsPerWhole: 45 },
	{ _id: zest, gramsPerWhole: 6 },
];
const piece = (value: number): Amount => ({ value, unit: "piece" });
const grams = (value: number): Amount => ({ value, unit: "g" });
const need = (amount?: Amount, partId?: GroceryPart["_id"]) => ({
	id: crypto.randomUUID(),
	amount,
	partId,
});
const onion = {
	measures: [{ id: "piece", name: { en: "Piece" }, amount: grams(100) }],
};

test("two halves are one, and only the total is rounded, up", () => {
	const half = need(piece(0.5));
	expect(totalOf([half, half], {}, [], "metric")).toEqual([piece(1)]);
	expect(totalOf([half, half, half], {}, [], "metric")).toEqual([piece(2)]);
	const third = need(piece(1 / 3));
	expect(totalOf([third, third, third], {}, [], "metric")).toEqual([piece(1)]);
	expect(totalOf([need(grams(12.2))], {}, [], "metric")).toEqual([grams(13)]);
});

test("the juice and the zest come from the same lemon", () => {
	const needs = [need(grams(45), juice), need(grams(6), zest)];
	expect(totalOf(needs, {}, parts, "metric")).toEqual([piece(1)]);
	// The juice of two lemons, and one that's used whole.
	expect(
		totalOf(
			[...needs, need(grams(40), juice), need(piece(1))],
			{},
			parts,
			"metric",
		),
	).toEqual([piece(3)]);
});

test("a part with an unknown yield adds no amount", () => {
	const needs = [need(grams(45), juice)];
	expect(totalOf(needs, {}, [{ _id: juice }], "metric")).toEqual([]);
});

test("units that convert add up, others stay side by side", () => {
	const needs = [need(grams(150)), need(piece(2))];
	expect(totalOf(needs, onion, [], "metric")).toEqual([piece(4)]);
	expect(totalOf(needs, {}, [], "metric")).toEqual([piece(2), grams(150)]);
	expect(
		totalOf(
			[need({ value: 1, unit: "kg" }), need(grams(250))],
			{},
			[],
			"metric",
		),
	).toEqual([{ value: 1.25, unit: "kg" }]);
});

test("what is only bought whole is counted in pieces", () => {
	const egg = { ...onion, isWholeOnly: true };
	const needs = [need(grams(120)), need(grams(110))];
	expect(totalOf(needs, egg, [], "metric")).toEqual([piece(3)]);
	expect(totalOf(needs, onion, [], "metric")).toEqual([grams(230)]);
});

test("without amounts there is no total", () => {
	expect(totalOf([need()], onion, [], "metric")).toEqual([]);
});
