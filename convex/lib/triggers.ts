import { foodSearchText } from "#/lib/food";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { foodCount, linkedFoodCount } from "./counts";
import { syncRecipeUses } from "./recipe_uses";
import { triggers } from "./search";

// Idempotent, so that `search:rebuild` can count the records from before the count.
triggers.register("foods", foodCount.idempotentTrigger());
triggers.register("ingredients", linkedFoodCount.idempotentTrigger());

type Renamed = {
	workspaceId: Id<"workspaces">;
	ingredientId?: Id<"ingredients">;
};

/** In the background, because an ingredient or a tag can be in hundreds of recipes. */
const refreshRecipes = ({ scheduler }: MutationCtx, renamed: Renamed) =>
	scheduler.runAfter(0, internal.recipes.refreshSearch, renamed);

triggers.register("recipes", async (ctx, { newDoc }) => {
	if (newDoc) await syncRecipeUses(ctx.innerDb, newDoc);
});

triggers.register("ingredients", async (ctx, { oldDoc, newDoc }) => {
	if (!oldDoc || !newDoc) return;
	if (foodSearchText(oldDoc) === foodSearchText(newDoc)) return;
	const { _id: ingredientId, workspaceId } = newDoc;
	await refreshRecipes(ctx, { workspaceId, ingredientId });
});

triggers.register("tags", async (ctx, { oldDoc, newDoc }) => {
	if (!oldDoc || !newDoc || oldDoc.name === newDoc.name) return;
	await refreshRecipes(ctx, { workspaceId: newDoc.workspaceId });
});

/** Everything that follows from a write. `functions.ts` adds it to each `ctx.db`. */
export { triggers };
