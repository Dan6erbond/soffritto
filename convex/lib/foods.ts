import type { PaginationOptions } from "convex/server";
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
import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import schema from "../schema";
import type { Reader, Writer } from "./context";
import { fail } from "./errors";
import { paginateList, searchWords } from "./lists";
import { withAuthors } from "./users";

/** More than all sources have together, and few enough to read at once. */
export const MAX_FOODS = 5000;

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
	ctx: QueryCtx,
	id: string,
): Promise<FoodDetails | null> {
	const foodId = ctx.db.normalizeId("foods", id);
	const food = foodId && (await ctx.db.get("foods", foodId));
	return food && foodDetailsSchema.parse(await withAuthors(ctx, food));
}

export async function requireFood(ctx: Reader, id: Id<"foods">) {
	return (await ctx.db.get("foods", id)) ?? fail("food_not_found");
}

/** The foods that match a text, the best first. Read only as many as you need. */
export function searchFoods(ctx: Reader, text: string) {
	return ctx.db
		.query("foods")
		.withSearchIndex("search_text", (q) =>
			q.search("searchText", searchWords(text)),
		);
}

/** For work that goes through all foods in batches. */
export function readFoods(ctx: Reader, paginationOpts: PaginationOptions) {
	return ctx.db.query("foods").paginate(paginationOpts);
}

export async function countFoods(ctx: Reader) {
	return (await ctx.db.query("foods").take(MAX_FOODS)).length;
}

export async function hasFoods(ctx: Reader) {
	return (await ctx.db.query("foods").first()) !== null;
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
