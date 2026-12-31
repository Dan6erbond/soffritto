import { describe, expect, it } from "vitest";
import { toMetric, withCelsius } from "./to-metric";

const fromUs = { from: "us", to: "metric" } as const;

describe("toMetric", () => {
	it("weighs what has a known weight, and pours what is like water", () => {
		const cups = { value: 2, unit: "cup" } as const;
		expect(toMetric(cups, { gramsPerMl: 0.53 }, fromUs)).toEqual({
			value: 250,
			unit: "g",
		});
		expect(toMetric(cups, { gramsPerMl: 1.03 }, fromUs)).toEqual({
			value: 475,
			unit: "ml",
		});
		expect(toMetric(cups, {}, fromUs)).toEqual({ value: 475, unit: "ml" });
	});

	it("rounds small amounts to one", () => {
		const oneOunce = { value: 1, unit: "oz" } as const;
		expect(toMetric(oneOunce, {}, fromUs)).toEqual({ value: 28, unit: "g" });
	});

	it("leaves what every kitchen can measure", () => {
		for (const unit of ["tbsp", "g", "piece"] as const) {
			expect(toMetric({ value: 1, unit }, {}, fromUs)).toBeUndefined();
		}
		const clove = { value: 1, measureId: "clove" };
		expect(toMetric(clove, {}, fromUs)).toBeUndefined();
	});

	it("depends on where the recipe and the kitchen are", () => {
		const cup = { value: 1, unit: "cup" } as const;
		const pound = { value: 1, unit: "lb" } as const;
		const atHome = { from: "us", to: "us" } as const;
		const nearby = { from: "australia", to: "metric" } as const;
		expect(toMetric(pound, {}, atHome)).toBeUndefined();
		expect(toMetric(cup, {}, nearby)).toBeUndefined();
		expect(toMetric(pound, {}, nearby)).toEqual({ value: 455, unit: "g" });
	});
});

it.each([
	["Heat the oven to 350°F.", "Heat the oven to 180 °C."],
	["Bake at 375 degrees Fahrenheit.", "Bake at 190 °C."],
	["Cook to 160-165 °F inside.", "Cook to 71-74 °C inside."],
	["Bake at 350°F (175°C).", "Bake at 350°F (175°C)."],
	["Mix 350 grams of flour.", "Mix 350 grams of flour."],
])("%s", (text, expected) => {
	expect(withCelsius(text, { to: "metric" }).text).toBe(expected);
});
