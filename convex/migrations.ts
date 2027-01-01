import type { MigrationFunctionReference } from "@convex-dev/migrations";
import { z } from "zod";
import { internal } from "./_generated/api";
import { internalAction } from "./lib/functions";
import { runMigrations, runTriggers } from "./lib/migrations";

export const countFoods = runTriggers("foods");
export const countLinkedFoods = runTriggers("ingredients");

/** From old to new. Each Convex remembers by their names which of them it has run. */
const all: MigrationFunctionReference[] = [
	internal.migrations.countFoods,
	internal.migrations.countLinkedFoods,
];

/** Runs after each deployment, from `npm run deploy` and `npm run dev`. */
export const runAll = internalAction({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await runMigrations(ctx, all);
		return null;
	},
});
