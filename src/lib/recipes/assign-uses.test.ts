import { describe, expect, it } from "vitest";
import type { StepInput } from "#/lib/schemas/recipe-form";
import { addUses, assignUses, suggestedAmount, takeUses } from "./assign-uses";

const step = (id: string, uses?: StepInput["uses"]): StepInput => ({
	id,
	title: undefined,
	text: undefined,
	kind: undefined,
	minutes: "",
	uses,
});
const flour = { id: "flour", amount: { value: "200", unit: "g" } };
const eggs = { id: "eggs", amount: { value: "3", unit: "piece" } };
const rest = (unit: string) => ({ value: "", unit });

it("leaves alone what someone assigned", () => {
	const byHand = {
		id: "u",
		lineId: "flour",
		note: undefined,
		amount: rest("g"),
	};
	const { steps, added } = assignUses(
		[step("a", [byHand]), step("b")],
		[[{ lineId: "eggs" }], [{ lineId: "flour" }, { lineId: "eggs" }]],
		[flour, eggs],
	);
	expect(steps[0].uses?.[0]).toBe(byHand);
	expect(steps.map(({ uses }) => uses?.map(({ lineId }) => lineId))).toEqual([
		["flour", "eggs"],
		["eggs"],
	]);
	expect(added).toHaveLength(2);
});

it("goes back and forth, and keeps what someone changed since", () => {
	const lines = [flour, eggs];
	const suggested = [[{ lineId: "flour" }, { lineId: "eggs" }], []];
	const before = [step("a"), step("b")];
	const { steps, added } = assignUses(before, suggested, lines);
	const [a, b] = steps;
	const note = { en: "beaten" };
	const edited = [
		{ ...a, uses: a.uses?.map((use) => ({ ...use, note })), minutes: "5" },
		b,
	];
	const undone = takeUses(edited, added);
	expect(undone.steps).toEqual([
		{ ...before[0], uses: [], minutes: "5" },
		before[1],
	]);
	expect(addUses(undone.steps, undone.taken, lines)).toEqual(edited);

	const byHand = { ...added[0].use, id: "u" };
	const again = addUses([step("a"), step("b", [byHand])], added, lines);
	expect(again[0].uses).toEqual([added[1].use]);
});

describe("the amount of a step", () => {
	it("is what its text says", () => {
		const some = { value: 50, unit: "g" } as const;
		expect(suggestedAmount({ amount: some }, flour)).toEqual({
			value: "50",
			unit: "g",
		});
		expect(suggestedAmount({ share: 0.5 }, flour).value).toBe("100");
		expect(suggestedAmount({ amount: { value: 2 } }, eggs)).toEqual({
			value: "2",
			unit: "piece",
		});
	});

	it("is left open for all of it, and for a count that doesn't fit", () => {
		const all = { value: 200, unit: "g" } as const;
		expect(suggestedAmount({ amount: all }, flour)).toEqual(rest("g"));
		expect(suggestedAmount({ amount: { value: 2 } }, flour)).toEqual(rest("g"));
	});
});
