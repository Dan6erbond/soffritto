import { expect, test } from "vitest";
import type { Amount, MeasureRegion, Unit } from "./schemas/common/amount";
import { foodFormSchema, type Measure } from "./schemas/food";
import * as units from "./units";
import { guessMeasureRegion, PIECE } from "./units";

type Food = Parameters<typeof units.toGrams>[1];
const toGrams = (
	amount: Amount,
	food: Food = {},
	region: MeasureRegion = "metric",
) => units.toGrams(amount, food, region);
const convertAmount = (amount: Amount, to: Unit, food: Food = {}) =>
	units.convertAmount(amount, to, food, "metric");

const measures: Measure[] = [
	{ id: "clove", name: { en: "Clove" }, amount: { value: 5, unit: "g" } },
	{
		id: "bulb",
		name: { en: "Bulb" },
		amount: { value: 10, measureId: "clove" },
	},
	{ id: PIECE, name: { en: "Piece" }, amount: { value: 1, measureId: "bulb" } },
	{ id: "jar", name: { en: "Jar" }, amount: { value: 200, unit: "ml" } },
	{ id: "bunch", name: { en: "Bunch" } },
];

test("converts between masses and between volumes", () => {
	expect(toGrams({ value: 1.5, unit: "kg" })).toBe(1500);
	expect(toGrams({ value: 1, unit: "lb" })).toBeCloseTo(453.59, 2);
	expect(convertAmount({ value: 2, unit: "dl" }, "ml")).toBeCloseTo(200);
	expect(convertAmount({ value: 3, unit: "tsp" }, "tbsp")).toBeCloseTo(1);
});

test("goes from volume to weight and back only if the food's weight is known", () => {
	const honey = { gramsPerMl: 1.4 };
	expect(toGrams({ value: 2, unit: "tbsp" }, honey)).toBeCloseTo(42);
	expect(convertAmount({ value: 140, unit: "g" }, "ml", honey)).toBeCloseTo(
		100,
	);
	expect(toGrams({ value: 2, unit: "tbsp" })).toBeUndefined();
	expect(convertAmount({ value: 140, unit: "g" }, "ml")).toBeUndefined();
});

test.each([
	["metric", 250, 15],
	["us", 236.59, 14.79],
	["uk", 250, 15],
	["australia", 250, 20],
] as const)("knows the cup and the tablespoon of %s", (region, cup, tbsp) => {
	const water = { gramsPerMl: 1 };
	expect(toGrams({ value: 1, unit: "cup" }, water, region)).toBeCloseTo(cup);
	expect(toGrams({ value: 1, unit: "tbsp" }, water, region)).toBeCloseTo(tbsp);
});

test.each([
	["en-US", "us"],
	["en-GB", "uk"],
	["en-AU", "australia"],
	["de-CH", "metric"],
	["en", "metric"],
])("guesses the region of %s", (language, region) => {
	expect(guessMeasureRegion(language)).toBe(region);
});

test("weighs a food's own measures, also through others", () => {
	const garlic = { measures };
	expect(toGrams({ value: 3, measureId: "clove" }, garlic)).toBe(15);
	expect(toGrams({ value: 2, measureId: "bulb" }, garlic)).toBe(100);
	expect(toGrams({ value: 2, unit: "piece" }, garlic)).toBe(100);
	expect(toGrams({ value: 1, measureId: "jar" }, garlic)).toBeUndefined();
	expect(
		toGrams({ value: 1, measureId: "jar" }, { measures, gramsPerMl: 0.5 }),
	).toBeCloseTo(100);
});

test("never guesses", () => {
	expect(toGrams({ value: 1, unit: "pinch" }, { measures })).toBeUndefined();
	expect(
		toGrams({ value: 1, measureId: "bunch" }, { measures }),
	).toBeUndefined();
	expect(
		toGrams({ value: 1, measureId: "gone" }, { measures }),
	).toBeUndefined();
	expect(toGrams({ value: 1, unit: "piece" })).toBeUndefined();
	const loop: Measure[] = [
		{ id: "a", name: { en: "A" }, amount: { value: 2, measureId: "b" } },
		{ id: "b", name: { en: "B" }, amount: { value: 2, measureId: "a" } },
	];
	expect(
		toGrams({ value: 1, measureId: "a" }, { measures: loop }),
	).toBeUndefined();
});

const typed = (id: string, value: string, unit: string) => ({
	id,
	name: { en: id },
	amount: { value, unit },
});
const parse = (measures: ReturnType<typeof typed>[]) =>
	foodFormSchema.safeParse({
		name: { en: "Garlic" },
		category: "produce",
		gramsPerMl: "60",
		measures,
	});
const mistakes = (measures: ReturnType<typeof typed>[]) =>
	parse(measures).error?.issues.map(({ path, message }) => [
		path.join("."),
		message,
	]);

test("the form reads measures, and the weight of 100 ml", () => {
	const { data } = parse([
		typed("clove", "4,5", "g"),
		typed("bulb", "10", "measure:clove"),
		typed("bunch", "", "g"),
	]);
	expect(data).toMatchObject({
		gramsPerMl: 0.6,
		measures: [
			{ id: "clove", amount: { value: 4.5, unit: "g" } },
			{ id: "bulb", amount: { value: 10, measureId: "clove" } },
			{ id: "bunch", amount: undefined },
		],
	});
	expect(parse([]).data?.measures).toBeUndefined();
});

test("the form refuses measures that lead back to themselves or to nothing", () => {
	expect(
		mistakes([
			typed("a", "2", "measure:b"),
			typed("b", "2", "measure:a"),
			typed("c", "2", "measure:gone"),
		]),
	).toEqual([
		["measures.0.amount.unit", "measure_circular"],
		["measures.1.amount.unit", "measure_circular"],
		["measures.2.amount.unit", "measure_unknown"],
	]);
	expect(mistakes([typed(PIECE, "1", "piece")])).toEqual([
		["measures.0.amount.unit", "measure_circular"],
	]);
	expect(mistakes([typed("a", "0", "g")])).toEqual([
		["measures.0.amount.value", "number_invalid"],
	]);
	expect(mistakes([typed("a", "some", "g")])).toEqual([
		["measures.0.amount.value", "number_invalid"],
	]);
});
