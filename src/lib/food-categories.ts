import { uniq } from "es-toolkit";
import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import { type FoodCategory, foodCategorySchema } from "./schemas/food";
import type { GroceryCategory } from "./schemas/grocery-category";

export const foodCategoryLabels: Record<FoodCategory, () => string> = {
	produce: m.category_produce,
	herbs_and_spices: m.category_herbs_and_spices,
	meat: m.category_meat,
	deli: m.category_deli,
	fish_and_seafood: m.category_fish_and_seafood,
	dairy: m.category_dairy,
	cheese: m.category_cheese,
	bakery: m.category_bakery,
	noodles: m.category_noodles,
	dry_goods: m.category_dry_goods,
	cereal: m.category_cereal,
	baking: m.category_baking,
	canned: m.category_canned,
	condiments_and_sauces: m.category_condiments_and_sauces,
	oil_and_vinegar: m.category_oil_and_vinegar,
	spreads: m.category_spreads,
	sweets: m.category_sweets,
	frozen: m.category_frozen,
	juices_and_soft_drinks: m.category_juices_and_soft_drinks,
	coffee_and_tea: m.category_coffee_and_tea,
	alcohol: m.category_alcohol,
	other: m.category_other,
};

export const foodCategoryIcons: Record<FoodCategory, IconName> = {
	produce: "carrot",
	herbs_and_spices: "sprout",
	meat: "beef",
	deli: "ham",
	fish_and_seafood: "fish",
	dairy: "milk",
	// Lucide has no cheese.
	cheese: "pizza",
	bakery: "croissant",
	noodles: "utensils",
	dry_goods: "bean",
	cereal: "wheat",
	baking: "cake-slice",
	canned: "cylinder",
	condiments_and_sauces: "soup",
	oil_and_vinegar: "amphora",
	spreads: "nut",
	sweets: "candy",
	frozen: "snowflake",
	juices_and_soft_drinks: "cup-soda",
	coffee_and_tea: "coffee",
	alcohol: "wine",
	other: "shopping-basket",
};

/**
 * A saved order with every category of food. One that it doesn't know yet comes after the
 * category it follows by default. What isn't food stays where it is.
 */
export function placeFoodCategories(saved: readonly GroceryCategory[] = []) {
	const ordered = uniq(saved);
	foodCategorySchema.options.forEach((category, index, defaults) => {
		if (ordered.includes(category)) return;
		const before = defaults[index - 1];
		ordered.splice(before ? ordered.indexOf(before) + 1 : 0, 0, category);
	});
	return ordered;
}

const isFood = (category: GroceryCategory): category is FoodCategory =>
	category in foodCategoryLabels;

/** The categories of food in the order of a workspace, or in ours if it has none. */
export const orderFoodCategories = (saved?: readonly GroceryCategory[]) =>
	placeFoodCategories(saved).filter(isFood);
