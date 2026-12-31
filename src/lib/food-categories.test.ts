import { without } from "es-toolkit";
import { expect, test } from "vitest";
import { orderFoodCategories } from "./food-categories";
import { foodCategorySchema } from "./schemas/food";

const defaults = foodCategorySchema.options;

test("without a saved order, categories come in the default one", () => {
	expect(orderFoodCategories()).toEqual(defaults);
	expect(orderFoodCategories([])).toEqual(defaults);
});

test("a saved order stays as it is", () => {
	const saved = [...defaults].reverse();
	expect(orderFoodCategories(saved)).toEqual(saved);
});

test("a category missing from the saved order follows its default neighbour", () => {
	const saved = without([...defaults].reverse(), "cheese", "produce");
	const ordered = orderFoodCategories(saved);
	expect(ordered).toHaveLength(defaults.length);
	expect(ordered[0]).toBe("produce");
	expect(ordered[ordered.indexOf("dairy") + 1]).toBe("cheese");
	expect(without(ordered, "cheese", "produce")).toEqual(saved);
});
