import { describe, expect, it } from "vitest";
import type { Amount, Unit } from "#/lib/schemas/common/amount";
import type { RecipeStep } from "#/lib/schemas/recipe";
import { piecesIn, scaleRecipe } from "./scale";
import { shareLines } from "./uses";

const of = (value: number, unit: Unit): Amount => ({ value, unit });
type Food = NonNullable<ReturnType<Parameters<typeof scaleRecipe>[2]>>;

/** Scales one line that some steps take from. */
function scale(
	factor: number,
	total: Amount | undefined,
	food: Food = {},
	asked: (Amount | undefined)[] = [],
) {
	const { lines, steps } = scaleRecipe(
		{
			lines: [{ id: "line", amount: total }],
			steps: asked.map(
				(amount, index): RecipeStep => ({
					id: String(index),
					text: {},
					uses: [{ id: String(index), lineId: "line", amount }],
				}),
			),
		},
		factor,
		() => food,
	);
	const { amounts, balances } = shareLines(lines, steps, () => food, "metric");
	return {
		total: lines[0].amount?.value,
		taken: asked.map((_, index) => amounts.get(String(index))?.value),
		balance: balances.get("line"),
	};
}
const pieces = (amount: Amount, food: Food) => piecesIn(amount, food, "metric");
const total = (...args: Parameters<typeof scale>) => scale(...args).total;

describe("scaleRecipe", () => {
	it("leaves the recipe as it is without another number of portions", () => {
		expect(total(1, of(0.77, "tsp"), { scaling: "gentle" })).toBe(0.77);
		expect(total(3, undefined)).toBeUndefined();
	});

	it("scales by what the food says, or its category", () => {
		expect(total(2, of(100, "g"))).toBe(200);
		expect(total(2, of(100, "g"), { scaling: "gentle" })).toBe(174);
		expect(total(2, of(100, "g"), { scaling: "very_gentle" })).toBe(141);
		expect(total(2, of(100, "g"), { category: "herbs_and_spices" })).toBe(174);
		const pepper: Food = { category: "herbs_and_spices", scaling: "normal" };
		expect(total(2, of(100, "g"), pepper)).toBe(200);
	});

	it("lets a line override its food", () => {
		const { lines } = scaleRecipe(
			{
				lines: [{ id: "a", amount: of(100, "g"), scaling: "normal" }],
				steps: [],
			},
			2,
			() => ({ scaling: "gentle" }),
		);
		expect(lines[0].amount?.value).toBe(200);
	});

	it.each([
		[2 / 3, of(1, "tsp"), 0.666667],
		[0.5, of(1.5, "cup"), 0.75],
		[2, of(1 / 3, "cup"), 0.666667],
		[0.25, of(0.25, "tsp"), 0.125],
		[1.5, of(125, "g"), 188],
		[3, of(333, "ml"), 1000],
		[0.5, of(7, "g"), 3.5],
		[0.01, of(10, "g"), 0.5],
		[1.5, of(0.35, "kg"), 0.53],
	])("%d times %o is what people can measure", (factor, amount, expected) => {
		expect(total(factor, amount)).toBe(expected);
	});

	it("never cuts what is only used whole", () => {
		const egg: Food = {
			isWholeOnly: true,
			measures: [{ id: "piece", name: {}, amount: of(50, "g") }],
		};
		expect(total(1.5, of(3, "piece"), egg)).toBe(5);
		expect(total(0.25, of(1, "piece"), egg)).toBe(1);
		expect(total(1.5, of(125, "g"), egg)).toBe(188);
		expect(pieces(of(200, "g"), egg)).toBe(4);
		expect(pieces(of(10, "g"), egg)).toBe(1);
		expect(pieces(of(2, "piece"), egg)).toBeUndefined();
		expect(pieces(of(200, "g"), { ...egg, measures: [] })).toBeUndefined();
	});

	it.each<
		[number, Amount, Food, (Amount | undefined)[], (number | undefined)[]]
	>([
		[1.5, of(250, "g"), {}, [of(125, "g"), of(125, "g")], [188, 187]],
		[3, of(3, "piece"), {}, [of(1, "piece"), undefined], [3, 6]],
		[
			0.5,
			of(5, "piece"),
			{ isWholeOnly: true },
			[of(4, "piece"), of(1, "piece")],
			[2, 1],
		],
		[
			0.5,
			of(4, "piece"),
			{ isWholeOnly: true },
			[1, 1, 1, 1].map((value) => of(value, "piece")),
			[0.5, 0.5, 0.5, 0.5],
		],
		[
			2,
			of(1, "tsp"),
			{ scaling: "gentle" },
			[of(0.5, "tsp"), of(0.5, "tsp")],
			[1, 0.75],
		],
	])("%d times %o still adds up in the steps", (factor, amount, food, asked, taken) => {
		const scaled = scale(factor, amount, food, asked);
		expect(scaled.taken).toEqual(taken);
		expect(scaled.balance).toEqual({});
	});

	it("keeps what nobody uses, and what is missing", () => {
		const left = scale(2, of(3, "piece"), {}, [of(1, "piece")]);
		expect(left.balance).toEqual({ left: of(4, "piece") });
		const missing = scale(2, of(2, "piece"), {}, [of(3, "piece")]);
		expect(missing.balance).toMatchObject({ missing: of(2, "piece") });
	});
});
