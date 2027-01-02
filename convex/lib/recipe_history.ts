import { createHistory } from "./history";
import { restoreRecipeVersion, showRecipe } from "./recipes";

export const recipeHistory = createHistory("recipes", {
	ignore: ["searchText", "sortName"],
	show: showRecipe,
	restore: restoreRecipeVersion,
});
