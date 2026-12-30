import type { QueryStream } from "convex-helpers/server/stream";
import type { DataTableConfig } from "#/lib/data-table-config";
import type { SortableColumnId } from "#/lib/data-table-types";
import { matchesFilters } from "#/lib/lists/filters";
import type { ListQuery, PaginationOpts } from "#/lib/lists/query";

const MAX_ROWS_READ = 500;

type Item<TData> = TData & Record<string, unknown>;

/**
 * One page of a list, filtered before it's cut. `sources` has a stream for every
 * field the config can sort by, each reading an index in that order.
 *
 * A filter that matches little returns a short page that isn't the last one.
 */
export async function paginateList<TData, TColumns, TItem extends Item<TData>>(
	config: DataTableConfig<TData, TColumns>,
	{
		paginationOpts,
		...query
	}: ListQuery<TColumns> & { paginationOpts: PaginationOpts },
	sources: Record<
		SortableColumnId<TColumns>,
		(order: "asc" | "desc") => QueryStream<TItem>
	>,
) {
	const { page, isDone, continueCursor, splitCursor } = await sources[
		query.sort.id
	](query.sort.desc ? "desc" : "asc")
		.filterWith(async (row) => matchesFilters(config, query, row))
		.paginate({
			...paginationOpts,
			// A page with a fixed end was already limited when it was first read.
			// Stopping it early would leave a gap before the next page.
			maximumRowsRead: paginationOpts.endCursor ? undefined : MAX_ROWS_READ,
		});
	// Without the stream's `pageStatus`: it asks the client to split a page that
	// reached the limit, where we want the short page and its cursor.
	return { page, isDone, continueCursor, splitCursor };
}
