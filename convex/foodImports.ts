import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import {
	foodSourceSchema,
	foodSourceStatusSchema,
	sourceFoodSchema,
} from "#/lib/schemas/food-data";
import {
	endFoodImport,
	getFoodImport,
	listFoodSources,
	runFoodImport,
	saveImportedFoods,
	startFoodImport,
} from "./lib/food_imports";
import {
	adminMutation,
	adminQuery,
	internalAction,
	jobMutation,
} from "./lib/functions";

const importArgs = z.object({ importId: idField("foodImports") });

export const listSources = adminQuery({
	args: {},
	returns: foodSourceStatusSchema.array(),
	handler: (ctx) => listFoodSources(ctx),
});

export const start = adminMutation({
	args: { source: foodSourceSchema },
	returns: z.null(),
	handler: async (ctx, { source }) => {
		await startFoodImport(ctx, source);
		return null;
	},
});

export const run = internalAction({
	args: importArgs.extend({ source: foodSourceSchema, startedBy: z.string() }),
	returns: z.null(),
	handler: async (ctx, job) => {
		await runFoodImport(ctx, job);
		return null;
	},
});

export const saveBatch = jobMutation({
	args: importArgs.extend({ foods: sourceFoodSchema.array() }),
	returns: z.null(),
	handler: async (ctx, { importId, foods }) => {
		await saveImportedFoods(ctx, await getFoodImport(ctx, importId), foods);
		return null;
	},
});

export const markFinished = jobMutation({
	args: importArgs,
	returns: z.null(),
	handler: async (ctx, { importId }) => {
		await endFoodImport(ctx, await getFoodImport(ctx, importId), "finishedAt");
		return null;
	},
});

export const markFailed = jobMutation({
	args: importArgs,
	returns: z.null(),
	handler: async (ctx, { importId }) => {
		await endFoodImport(ctx, await getFoodImport(ctx, importId), "failedAt");
		return null;
	},
});
