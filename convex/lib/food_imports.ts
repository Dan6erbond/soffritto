import { chunk, countBy } from "es-toolkit";
import { jobState } from "#/lib/jobs";
import {
	type FoodSource,
	foodSourceSchema,
	type SourceFood,
	sourceFoodSchema,
} from "#/lib/schemas/food-data";
import type { FoodSourceStatus } from "#/lib/schemas/food-source-status";
import { listedJobSchema } from "#/lib/schemas/job";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { ActionCtx } from "../_generated/server";
import type { Reader, Writer } from "./context";
import { foodSourceAdapters } from "./food_sources";
import { saveSourceFood } from "./foods";
import { advanceJob, latestFinishedJob, latestJob } from "./jobs";

const FOODS_PER_BATCH = 50;

export function listFoodSources(ctx: Reader): Promise<FoodSourceStatus[]> {
	const listed = listedJobSchema.nullable();
	return Promise.all(
		foodSourceSchema.options.map(async (source) => {
			const target = { kind: "importFoods", source } as const;
			return {
				source,
				latest: listed.parse(await latestJob(ctx, target)),
				latestFinished: listed.parse(await latestFinishedJob(ctx, target)),
			};
		}),
	);
}

/** While this is true, the foods are incomplete. */
export async function isImportingFoods(ctx: Reader) {
	const sources = await listFoodSources(ctx);
	return sources.some(
		({ latest }) => latest !== null && jobState(latest) === "running",
	);
}

export async function runFoodImport(
	ctx: ActionCtx,
	source: FoodSource,
	jobId: Id<"jobs">,
) {
	const foods = sourceFoodSchema
		.array()
		.min(1)
		.parse(await foodSourceAdapters[source]());
	for (const batch of chunk(foods, FOODS_PER_BATCH)) {
		await ctx.runMutation(internal.foodImports.saveBatch, {
			jobId,
			source,
			foods: batch,
			total: foods.length,
		});
	}
}

export async function saveImportedFoods(
	ctx: Writer,
	job: Doc<"jobs">,
	source: FoodSource,
	foods: SourceFood[],
	total: number,
) {
	const results = await Promise.all(
		foods.map((food) => saveSourceFood(ctx, source, food)),
	);
	const counts = countBy(results, (result) => result ?? "unchanged");
	await advanceJob(ctx, job, {
		done: foods.length,
		total,
		added: counts.added,
		updated: counts.updated,
	});
}
