import type { IconName } from "lucide-react/dynamic";
import { m } from "#/paraglide/messages";
import {
	foodCategoryIcons,
	foodCategoryLabels,
	placeFoodCategories,
} from "./food-categories";
import {
	type GroceryCategory,
	groceryCategorySchema,
} from "./schemas/grocery-category";

export const groceryCategoryLabels: Record<GroceryCategory, () => string> = {
	...foodCategoryLabels,
	cleaning: m.category_cleaning,
	personal_care: m.category_personal_care,
	household: m.category_household,
	pets: m.category_pets,
};

export const groceryCategoryIcons: Record<GroceryCategory, IconName> = {
	...foodCategoryIcons,
	cleaning: "spray-can",
	personal_care: "bath",
	household: "house",
	pets: "paw-print",
};

/** Like `orderFoodCategories`. What isn't food comes last until someone moves it. */
export function orderGroceryCategories(saved?: readonly GroceryCategory[]) {
	const placed = placeFoodCategories(saved);
	const missing = groceryCategorySchema.options.filter(
		(category) => !placed.includes(category),
	);
	return [...placed, ...missing];
}
