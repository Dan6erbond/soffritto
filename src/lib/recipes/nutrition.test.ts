import { expect, it } from "vitest";
import type { FoodFields } from "#/lib/schemas/food";
import { addUpNutrition, divideNutrition } from "./nutrition";

type Food = Pick<FoodFields, "nutrition" | "gramsPerMl">;

const flour = { nutrition: { kcal: 350, protein: 10, fat: 1, carbs: 72 } };
const butter = { nutrition: { kcal: 740, fat: 82 }, gramsPerMl: 0.9 };
const salt = { nutrition: { kcal: 0, protein: 0, fat: 0, carbs: 0 } };
const light = { gramsPerMl: 0.5 };
const g = (value: number) => ({ value, unit: "g" }) as const;

it("adds up what is known", () => {
	const { total, gaps } = addUpNutrition<Food>(
		[
			{ ingredient: flour, amount: g(200) },
			{
				ingredient: { ...flour, ...light },
				amount: { value: 200, unit: "ml" },
			},
			{ ingredient: salt },
			{ ingredient: salt, amount: { value: 1, unit: "pinch" } },
		],
		"metric",
	);
	expect(total).toEqual({ kcal: 1050, protein: 30, fat: 3, carbs: 216 });
	expect(gaps).toEqual([]);
	expect(divideNutrition(total, 4)).toMatchObject({ kcal: 262.5 });
});

it("says what is missing, and why", () => {
	const unknown = {};
	const { total, gaps } = addUpNutrition(
		[
			{ ingredient: butter, amount: g(100) },
			{ ingredient: unknown, amount: g(100) },
			{ ingredient: flour },
			{ ingredient: flour, amount: { value: 1, unit: "cup" } },
		],
		"metric",
	);
	expect(total).toMatchObject({ kcal: 740, fat: 82 });
	expect(gaps).toEqual([
		{ ingredient: butter, reason: "nutrition" },
		{ ingredient: unknown, reason: "nutrition" },
		{ ingredient: flour, reason: "amount" },
		{ ingredient: flour, reason: "weight" },
	]);
});
