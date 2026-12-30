import { stream } from "convex-helpers/server/stream";
import { isEqual, mapValues } from "es-toolkit";
import { foodList } from "#/lib/lists/foods";
import type { InferListArgs } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import {
	type FoodDetails,
	type FoodSource,
	foodDetailsSchema,
	listedFoodSchema,
	type SourceFood,
	sourceFoodSchema,
} from "#/lib/schemas/food-data";
import schema from "../schema";
import type { Reader, Writer } from "./context";
import { paginateList } from "./lists";

/** One page of all foods. `language` is the one to sort names in. */
export function listFoods(
	ctx: Reader,
	{
		language,
		...args
	}: InferListArgs<typeof foodList> & { language: Language },
) {
	const foods = stream(ctx.db, schema).query("foods");
	return paginateList(foodList, args, {
		sources: {
			name: (order) => foods.withIndex(`by_sortName_${language}`).order(order),
			updatedAt: (order) => foods.withIndex("by_updatedAt").order(order),
		},
		searchSource: (text) =>
			ctx.db
				.query("foods")
				.withSearchIndex("search_text", (q) => q.search("searchText", text)),
		toRow: (food) => listedFoodSchema.parse(food),
	});
}

/** Null for an id that doesn't exist, as in an address that someone changed. */
export async function getFood(
	ctx: Reader,
	id: string,
): Promise<FoodDetails | null> {
	const foodId = ctx.db.normalizeId("foods", id);
	const food = foodId && (await ctx.db.get("foods", foodId));
	return food && foodDetailsSchema.parse(food);
}

/**
 * Adds a food of a source, or updates the one with the same id there. Says which of
 * the two it did, or null if nothing has changed.
 */
export async function saveSourceFood(
	ctx: Writer,
	source: FoodSource,
	food: SourceFood,
) {
	const stored = await ctx.db
		.query("foods")
		.withIndex("by_source_and_sourceId", (q) =>
			q.eq("source", source).eq("sourceId", food.sourceId),
		)
		.unique();
	if (!stored) {
		await ctx.db.insert("foods", { ...food, source });
		return "added";
	}
	if (isEqual(sourceFoodSchema.parse(stored), food)) return null;
	// Also clears what the source no longer has.
	const cleared = mapValues(sourceFoodSchema.shape, () => undefined);
	await ctx.db.patch("foods", stored._id, { ...cleared, ...food });
	return "updated";
}
