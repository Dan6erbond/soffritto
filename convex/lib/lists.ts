import type { QueryStream } from "convex-helpers/server/stream";
import type { SortableColumnId } from "#/lib/data-table-types";
import { matchesFilters } from "#/lib/lists/filters";
import type { ListConfig } from "#/lib/lists/list-config";
import type { ListQuery, PaginationOpts } from "#/lib/lists/query";

const MAX_ROWS_READ = 500;

type Item = Record<string, unknown>;

/**
 * One page of a list, filtered before it's cut.
 *
 * A filter that matches little returns a short page that isn't the last one.
 */
export async function paginateList<
	TRow extends object,
	TColumns,
	TDoc extends Item,
>(
	config: ListConfig<TRow, TColumns>,
	{
		paginationOpts,
		...query
	}: ListQuery<TColumns> & { paginationOpts: PaginationOpts },
	{
		sources,
		toRow,
	}: {
		/** A stream for every field the list can sort by, reading an index in that order. */
		sources: Record<
			SortableColumnId<TColumns>,
			(order: "asc" | "desc") => QueryStream<TDoc>
		>;
		/**
		 * Makes the row that the browser gets and that the filters see. It runs for every
		 * document that's read, also for those the filters leave out.
		 */
		toRow: (doc: TDoc) => TRow | Promise<TRow>;
	},
) {
	const order = query.sort.desc ? "desc" : "asc";
	const { page, isDone, continueCursor, splitCursor } = await sources[
		query.sort.id
	](order)
		.map(async (doc) => toRow(doc))
		.filterWith(async (row) => matchesFilters(config, query, row))
		.paginate({
			...paginationOpts,
			// A page with a fixed end was already limited when it was first read.
			// Stopping it early would leave a gap before the next page.
			maximumRowsRead: paginationOpts.endCursor ? undefined : MAX_ROWS_READ,
		});
	// Without the stream's `pageStatus`: it asks the client to split a page that
	// reached the limit, where we want the short page and its cursor.
	return {
		page,
		isDone,
		continueCursor,
		splitCursor: splitCursor ?? undefined,
	};
}
