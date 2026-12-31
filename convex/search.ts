import { z } from "zod";
import { internal } from "./_generated/api";
import { internalMutation } from "./lib/functions";
import { rebuildTable, tables } from "./lib/search";

/**
 * Runs the triggers again for a whole table, which fills `searchText`, `sortName` and
 * the counts: after what they hold changed, or after `npx convex import` or an edit in
 * the dashboard, which run no triggers.
 */
export const rebuild = internalMutation({
	args: {
		table: z.enum(tables),
		cursor: z.string().nullable().default(null),
	},
	returns: z.null(),
	handler: async (ctx, { table, cursor }) => {
		const next = await rebuildTable(ctx, table, cursor);
		if (next) {
			await ctx.scheduler.runAfter(0, internal.search.rebuild, {
				table,
				cursor: next,
			});
		}
		return null;
	},
});
