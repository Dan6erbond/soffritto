import { isEqual } from "es-toolkit";
import { foodSearchText } from "#/lib/food";
import { productSearchText } from "#/lib/products";
import type { Item } from "#/lib/schemas/common/item";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { foodCount, linkedFoodCount } from "./counts";
import { recipeHistory } from "./recipe_history";
import { syncRecipeUses } from "./recipe_uses";
import { triggers } from "./search";

// Idempotent, so that `search:rebuild` can count the records from before the count.
triggers.register("foods", foodCount.idempotentTrigger());
triggers.register("ingredients", linkedFoodCount.idempotentTrigger());

type Renamed = {
	workspaceId: Id<"workspaces">;
	item?: Item;
};

/** In the background, because an ingredient, a recipe or a tag can be in hundreds of recipes. */
const refreshRecipes = ({ scheduler }: MutationCtx, renamed: Renamed) =>
	scheduler.runAfter(0, internal.recipes.refreshSearch, renamed);

triggers.register("recipes", async (ctx, { oldDoc, newDoc }) => {
	if (!newDoc) return;
	await syncRecipeUses(ctx.innerDb, newDoc);
	if (!oldDoc || isEqual(oldDoc.title, newDoc.title)) return;
	const { _id: recipeId, workspaceId } = newDoc;
	await refreshRecipes(ctx, { workspaceId, item: { recipeId } });
});

triggers.register("ingredients", async (ctx, { oldDoc, newDoc }) => {
	if (!oldDoc || !newDoc) return;
	if (foodSearchText(oldDoc) === foodSearchText(newDoc)) return;
	const { _id: ingredientId, workspaceId } = newDoc;
	await refreshRecipes(ctx, { workspaceId, item: { ingredientId } });
});

triggers.register("products", async (ctx, { oldDoc, newDoc }) => {
	if (!oldDoc || !newDoc) return;
	if (productSearchText(oldDoc) === productSearchText(newDoc)) return;
	await ctx.scheduler.runAfter(0, internal.stock.refreshSearch, {
		productId: newDoc._id,
	});
});

triggers.register("tags", async (ctx, { oldDoc, newDoc }) => {
	if (!oldDoc || !newDoc || oldDoc.name === newDoc.name) return;
	await refreshRecipes(ctx, { workspaceId: newDoc.workspaceId });
});

recipeHistory.register(triggers);

/** Everything that follows from a write. `functions.ts` adds it to each `ctx.db`. */
export { triggers };
