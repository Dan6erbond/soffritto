import { useMemo } from "react";
import { orderFoodCategories } from "#/lib/food-categories";
import { useWorkspace } from "./use-workspace";

/** All food categories, in the order that the open workspace has chosen. */
export function useFoodCategories() {
	const { categoryOrder } = useWorkspace();
	return useMemo(() => orderFoodCategories(categoryOrder), [categoryOrder]);
}
