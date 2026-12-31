import { expect, test } from "vitest";
import { conditionOf, presetTemperatures } from "./stock";
import { convertTemperature } from "./temperature";

test("works out the condition from the temperature of a place", () => {
	expect(conditionOf(presetTemperatures.freezer)).toBe("frozen");
	expect(conditionOf(presetTemperatures.fridge)).toBe("chilled");
	expect(conditionOf(presetTemperatures.cellar)).toBe("cool");
	expect(conditionOf({ value: 0, unit: "fahrenheit" })).toBe("frozen");
});

test("converts temperatures both ways", () => {
	expect(
		convertTemperature({ value: 200, unit: "celsius" }, "fahrenheit").value,
	).toBe(392);
	expect(
		convertTemperature({ value: 32, unit: "fahrenheit" }, "celsius").value,
	).toBe(0);
});
