import { chunk, countBy } from "es-toolkit";
import { foodImportState, IMPORT_TIMEOUT } from "#/lib/food-imports";
import {
	type FoodSource,
	type FoodSourceStatus,
	foodSourceSchema,
	listedFoodImportSchema,
	type SourceFood,
	sourceFoodSchema,
} from "#/lib/schemas/food-data";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { ActionCtx } from "../_generated/server";
import type { AuthedMutationCtx, Reader, Writer } from "./context";
import { fail } from "./errors";
import { foodSourceAdapters } from "./food_sources";
import { saveSourceFood } from "./foods";

const FOODS_PER_BATCH = 50;

function latestImport(ctx: Reader, source: FoodSource) {
	return ctx.db
		.query("foodImports")
		.withIndex("by_source", (q) => q.eq("source", source))
		.order("desc")
		.first();
}

function latestFinishedImport(ctx: Reader, source: FoodSource) {
	return ctx.db
		.query("foodImports")
		.withIndex("by_source_and_finishedAt", (q) =>
			q.eq("source", source).gt("finishedAt", 0),
		)
		.order("desc")
		.first();
}

export function listFoodSources(ctx: Reader): Promise<FoodSourceStatus[]> {
	const listed = listedFoodImportSchema.nullable();
	return Promise.all(
		foodSourceSchema.options.map(async (source) => ({
			source,
			latest: listed.parse(await latestImport(ctx, source)),
			latestFinished: listed.parse(await latestFinishedImport(ctx, source)),
		})),
	);
}

/** Only one import of a source runs at a time. */
export async function startFoodImport(
	ctx: AuthedMutationCtx,
	source: FoodSource,
) {
	const latest = await latestImport(ctx, source);
	if (latest && foodImportState(latest) === "running") {
		fail("food_import_running");
	}
	const importId = await ctx.db.insert("foodImports", {
		source,
		total: 0,
		added: 0,
		updated: 0,
	});
	const job = { importId, startedBy: ctx.user.id };
	await ctx.scheduler.runAfter(0, internal.foodImports.run, { ...job, source });
	// Convex never runs an action twice, so one that breaks off can't say so itself.
	await ctx.scheduler.runAfter(
		IMPORT_TIMEOUT,
		internal.foodImports.markFailed,
		job,
	);
}

/** The import itself. Its record follows along, so that the page can show it. */
export async function runFoodImport(
	ctx: ActionCtx,
	{
		source,
		...job
	}: { source: FoodSource; importId: Id<"foodImports">; startedBy: string },
) {
	try {
		const foods = sourceFoodSchema
			.array()
			.min(1)
			.parse(await foodSourceAdapters[source]());
		for (const batch of chunk(foods, FOODS_PER_BATCH)) {
			await ctx.runMutation(internal.foodImports.saveBatch, {
				...job,
				foods: batch,
			});
		}
		await ctx.runMutation(internal.foodImports.markFinished, job);
	} catch (error) {
		// The page has to know. The error itself goes on into the logs.
		await ctx.runMutation(internal.foodImports.markFailed, job);
		throw error;
	}
}

const isOver = (foodImport: Doc<"foodImports">) =>
	foodImportState(foodImport) !== "running";

export async function getFoodImport(ctx: Reader, id: Id<"foodImports">) {
	const foodImport = await ctx.db.get("foodImports", id);
	if (!foodImport) throw new Error(`There is no import ${id}`);
	return foodImport;
}

export async function saveImportedFoods(
	ctx: Writer,
	foodImport: Doc<"foodImports">,
	foods: SourceFood[],
) {
	if (isOver(foodImport)) throw new Error("This import is already over.");
	const { _id, source, total, added, updated } = foodImport;
	const results = await Promise.all(
		foods.map((food) => saveSourceFood(ctx, source, food)),
	);
	const counts = countBy(results, (result) => result ?? "unchanged");
	await ctx.db.patch("foodImports", _id, {
		total: total + foods.length,
		added: added + (counts.added ?? 0),
		updated: updated + (counts.updated ?? 0),
	});
}

export async function endFoodImport(
	ctx: Writer,
	foodImport: Doc<"foodImports">,
	time: "finishedAt" | "failedAt",
) {
	if (isOver(foodImport)) return;
	await ctx.db.patch("foodImports", foodImport._id, { [time]: Date.now() });
}
