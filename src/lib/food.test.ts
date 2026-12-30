import { expect, test } from "vitest";
import { z } from "zod";
import { foodSearchText, foodSortName } from "./food";
import { foodFormSchema } from "./schemas/food";

test("the search text has every name in every language once", () => {
	const text = foodSearchText({
		name: { en: "Leek", de: "Lauch" },
		pluralName: { en: "Leeks", de: "Lauch" },
		aliases: { de: ["Porree", "Breitlauch"] },
	});
	expect(text).toBe("Leek Lauch Leeks Porree Breitlauch");
	expect(foodSearchText({ name: { en: "Salt" } })).toBe("Salt");
});

test("the sort name ignores accents, and falls back to another language", () => {
	expect(foodSortName({ name: { en: "Egg", de: "Äpfel" } })).toEqual({
		en: "egg",
		de: "apfel",
	});
	expect(foodSortName({ name: { de: "Rösti" } })).toEqual({
		en: "rosti",
		de: "rosti",
	});
});

test("the form keeps only the nutrition that someone filled in", () => {
	const empty = { name: { en: "Oil" }, category: "oil_and_vinegar" } as const;
	expect(foodFormSchema.parse(empty).nutrition).toBeUndefined();
	const typed = { kcal: "884", protein: "0", fat: "99,5", carbs: " " };
	const { nutrition } = foodFormSchema.parse({ ...empty, nutrition: typed });
	expect(nutrition).toEqual({ kcal: 884, protein: 0, fat: 99.5 });
	expect(z.encode(foodFormSchema, { ...empty, nutrition }).nutrition).toEqual({
		kcal: "884",
		protein: "0",
		fat: "99.5",
	});
});

test("the form says what is wrong, and where", () => {
	const { error } = foodFormSchema.safeParse({
		name: { en: "x".repeat(101) },
		category: null,
		nutrition: { kcal: "many", protein: "101", fat: "-1" },
	});
	expect(error?.issues.map(({ path, message }) => [path, message])).toEqual([
		[["name", "en"], "food_name_length"],
		[["category"], "required"],
		[["nutrition", "kcal"], "number_invalid"],
	]);
});
