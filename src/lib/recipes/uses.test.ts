import { describe, expect, it } from "vitest";
import type { Amount } from "#/lib/schemas/common/amount";
import type { Measure } from "#/lib/schemas/food";
import type { RecipeStep } from "#/lib/schemas/recipe";
import { shareLines, withKnownUses } from "./uses";

const garlic: { measures: Measure[] } = {
	measures: [
		// Nobody knows what a clove weighs.
		{ id: "clove", name: { en: "Clove" } },
		{
			id: "bulb",
			name: { en: "Bulb" },
			amount: { value: 10, measureId: "clove" },
		},
	],
};
const pieces = (value: number): Amount => ({ value, unit: "piece" });

/** Shares one line between steps that ask for these amounts. */
function share(total: Amount | undefined, asked: (Amount | undefined)[]) {
	const { amounts, balances } = shareLines(
		[{ id: "line", amount: total }],
		asked.map((amount, index) => ({
			uses: [{ id: String(index), lineId: "line", amount }],
		})),
		() => garlic,
		"metric",
	);
	return {
		taken: asked.map((_, index) => amounts.get(String(index))),
		balance: balances.get("line"),
	};
}

describe("shareLines", () => {
	it("says what is left", () => {
		expect(share(pieces(2), [pieces(1)]).balance).toEqual({ left: pieces(1) });
		expect(share(pieces(2), [pieces(1), pieces(1)]).balance).toEqual({});
		expect(share(pieces(1), [pieces(0.333), pieces(0.667)]).balance).toEqual(
			{},
		);
	});

	it("gives whatever is left to the last step that asks for it", () => {
		expect(share(pieces(3), [undefined, pieces(1), undefined])).toEqual({
			taken: [undefined, pieces(1), pieces(2)],
			balance: {},
		});
	});

	it("counts in the unit that is easier to read", () => {
		const bulb = { value: 1, measureId: "bulb" };
		const cloves = { value: 3, measureId: "clove" };
		expect(share(bulb, [cloves]).balance).toEqual({
			left: { value: 7, measureId: "clove" },
		});
		const { balance } = share({ value: 1, unit: "kg" }, [
			{ value: 200, unit: "g" },
		]);
		expect(balance).toEqual({ left: { value: 800, unit: "g" } });
	});

	it("says what is missing", () => {
		expect(share(pieces(2), [pieces(2), pieces(1), undefined])).toEqual({
			taken: [pieces(2), pieces(1), undefined],
			balance: { missing: pieces(1), needed: pieces(3) },
		});
	});

	it("shows no balance if units can't be compared", () => {
		const grams: Amount = { value: 100, unit: "g" };
		expect(share(pieces(2), [grams, undefined])).toEqual({
			taken: [grams, undefined],
			balance: undefined,
		});
		expect(share(undefined, [grams]).balance).toBeUndefined();
	});
});

it("drops the uses of a line that is gone, and names new measures", () => {
	const step = { id: "s", text: { en: "" } } as RecipeStep;
	const asked = { value: 1, measureId: "new" };
	const uses = [
		{ id: "a", lineId: "gone" },
		{ id: "b", lineId: "line", amount: asked },
	];
	const line = { id: "line", amount: { value: 2, measureId: "clove" } };
	expect(withKnownUses([{ ...step, uses }], [line])).toEqual([
		{
			...step,
			uses: [
				{ id: "b", lineId: "line", amount: { value: 1, measureId: "clove" } },
			],
		},
	]);
	expect(withKnownUses([{ ...step, uses }], [])).toEqual([step]);
});
