import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import { foodSourceSchema, sourceFoodSchema } from "#/lib/schemas/food-data";
import { foodSourceStatusSchema } from "#/lib/schemas/food-source-status";
import { internal } from "./_generated/api";
import {
	listFoodSources,
	runFoodImport,
	saveImportedFoods,
} from "./lib/food_imports";
import {
	adminMutation,
	adminQuery,
	internalAction,
	jobMutation,
	jobWorkflow,
} from "./lib/functions";
import { startJob } from "./lib/jobs";

export const listSources = adminQuery({
	args: {},
	returns: foodSourceStatusSchema.array(),
	handler: (ctx) => listFoodSources(ctx),
});

export const start = adminMutation({
	args: { source: foodSourceSchema },
	returns: z.null(),
	handler: async (ctx, { source }) => {
		await startJob(ctx, { kind: "importFoods", source });
		return null;
	},
});

export const importWorkflow = jobWorkflow(async (step, { jobId, source }) => {
	if (!source) throw new Error("An import needs a source.");
	// The import skips what hasn't changed at the source, but how we search, sort and
	// count it can have changed since the last one.
	await step.runAction(internal.search.rebuild, { table: "foods" });
	await step.runAction(internal.search.rebuild, { table: "ingredients" });
	await step.runAction(internal.foodImports.run, { jobId, source });
});

/** One step for all of it, because what steps pass on may not exceed 1 MB. */
export const run = internalAction({
	args: { jobId: idField("jobs"), source: foodSourceSchema },
	returns: z.null(),
	handler: async (ctx, { jobId, source }) => {
		await runFoodImport(ctx, source, jobId);
		return null;
	},
});

export const saveBatch = jobMutation({
	args: {
		source: foodSourceSchema,
		foods: sourceFoodSchema.array(),
		total: z.number(),
	},
	returns: z.null(),
	handler: async (ctx, { source, foods, total }) => {
		await saveImportedFoods(ctx, ctx.job, source, foods, total);
		return null;
	},
});
