import { expect, test } from "vitest";
import { amountSchema } from "./amount";

const isAmount = (amount: object) => amountSchema.safeParse(amount).success;

test("an amount has a unit or a measure, never both or neither", () => {
	expect(isAmount({ value: 2, unit: "tbsp" })).toBe(true);
	expect(isAmount({ value: 3, measureId: "clove" })).toBe(true);
	expect(isAmount({ value: 3, unit: "g", measureId: "clove" })).toBe(false);
	expect(isAmount({ value: 3 })).toBe(false);
});

test("an amount is more than nothing", () => {
	expect(isAmount({ value: 0, unit: "g" })).toBe(false);
	expect(isAmount({ value: 0.5, unit: "piece" })).toBe(true);
});
