import { expect, test } from "vitest";
import { orderFoodCategories } from "./food-categories";
import { orderGroceryCategories } from "./grocery-categories";
import { foodCategorySchema } from "./schemas/food";
import { groceryCategorySchema } from "./schemas/grocery-category";

test("an order from before there were groceries gets the new categories at the end", () => {
	const saved = [...foodCategorySchema.options].reverse();
	const others = ["cleaning", "personal_care", "household", "pets"];
	expect(orderGroceryCategories(saved)).toEqual([...saved, ...others]);
	expect(orderGroceryCategories()).toEqual(groceryCategorySchema.options);
});

test("ingredients only see the categories of food, in the same order", () => {
	const saved = ["pets", "dairy", "cleaning", "produce"] as const;
	expect(orderGroceryCategories(saved).slice(0, 2)).toEqual(["pets", "dairy"]);
	const foods = orderFoodCategories(saved);
	expect(foods).toHaveLength(foodCategorySchema.options.length);
	expect(foods.indexOf("dairy")).toBeLessThan(foods.indexOf("produce"));
});
