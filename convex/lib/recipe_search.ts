import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { usesOf } from "./recipe_uses";
import { fillTexts } from "./search";

const RECIPES_PER_BATCH = 50;

/** Fills the search text of some recipes again, and goes on with the rest afterwards. */
export async function refreshRecipeSearch(
	ctx: MutationCtx,
	{
		cursor = null,
		...which
	}: {
		workspaceId: Id<"workspaces">;
		ingredientId?: Id<"ingredients">;
		cursor?: string | null;
	},
) {
	const { workspaceId, ingredientId } = which;
	const opts = { cursor, numItems: RECIPES_PER_BATCH };
	let recipes: (Doc<"recipes"> | null)[];
	let next: { isDone: boolean; continueCursor: string };
	if (ingredientId) {
		const uses = await usesOf(
			ctx,
			{ _id: workspaceId },
			{ ingredientId },
		).paginate(opts);
		recipes = await Promise.all(
			uses.page.map(({ recipeId }) => ctx.db.get("recipes", recipeId)),
		);
		next = uses;
	} else {
		const all = await ctx.db
			.query("recipes")
			.withIndex("by_workspaceId_and_archivedAt", (q) =>
				q.eq("workspaceId", workspaceId),
			)
			.paginate(opts);
		recipes = all.page;
		next = all;
	}
	for (const recipe of recipes) {
		if (recipe) await fillTexts(ctx.db, "recipes", recipe);
	}
	if (next.isDone) return;
	await ctx.scheduler.runAfter(0, internal.recipes.refreshSearch, {
		...which,
		cursor: next.continueCursor,
	});
}
