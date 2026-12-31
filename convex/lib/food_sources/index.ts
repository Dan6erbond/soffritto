import type { FoodSource, SourceFood } from "#/lib/schemas/food-data";
import { loadTandoorFoods } from "./tandoor";

/** Downloads the foods of each source and turns them into ours. */
export const foodSourceAdapters: Record<
	FoodSource,
	() => Promise<SourceFood[]>
> = {
	tandoor: loadTandoorFoods,
};
