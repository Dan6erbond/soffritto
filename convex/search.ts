import { z } from "zod";
import { internal } from "./_generated/api";
import { internalAction, internalMutation } from "./lib/functions";
import { rebuildTable, tables } from "./lib/search";

const table = z.enum(tables);

/**
 * Runs the triggers again for a whole table, which fills `searchText`, `sortName` and
 * the counts: after `npx convex import` or an edit in the dashboard, which run no
 * triggers. When what they hold changes, that's a migration in migrations.ts.
 */
export const rebuild = internalAction({
	args: { table },
	returns: z.null(),
	handler: async (ctx, { table }) => {
		let cursor: string | null = null;
		do {
			cursor = await ctx.runMutation(internal.search.rebuildBatch, {
				table,
				cursor,
			});
		} while (cursor);
		return null;
	},
});

export const rebuildBatch = internalMutation({
	args: { table, cursor: z.string().nullable() },
	returns: z.string().nullable(),
	handler: (ctx, { table, cursor }) => rebuildTable(ctx, table, cursor),
});
