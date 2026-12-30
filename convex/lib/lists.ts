import type { QueryStream } from "convex-helpers/server/stream";
import type { SortableColumnId } from "#/lib/data-table-types";
import { foldText } from "#/lib/fold-text";
import { matchesFilters } from "#/lib/lists/filters";
import type { ListConfig } from "#/lib/lists/list-config";
import type { ListQuery, PaginationOpts } from "#/lib/lists/query";

const MAX_ROWS_READ = 500;
const MAX_MATCHES = 50;
/** Convex refuses a search with more. */
const MAX_SEARCH_WORDS = 16;

type Item = Record<string, unknown>;

/** What someone typed, as an index on `searchText` takes it. */
export function searchWords(typed: string) {
	return foldText(typed.trim())
		.split(/\s+/)
		.slice(0, MAX_SEARCH_WORDS)
		.join(" ");
}

/** Convex's streams can't search, so this reads the matches one by one. */
async function findBestMatches<TDoc, TRow>(
	docs: AsyncIterable<TDoc>,
	toRow: (doc: TDoc) => TRow | Promise<TRow>,
	isMatch: (row: TRow) => boolean,
) {
	const rows: TRow[] = [];
	let read = 0;
	for await (const doc of docs) {
		const row = await toRow(doc);
		if (isMatch(row)) rows.push(row);
		read += 1;
		if (rows.length === MAX_MATCHES || read === MAX_ROWS_READ) break;
	}
	return rows;
}

/**
 * One page of a list, filtered before it's cut.
 *
 * A filter that matches little returns a short page that isn't the last one. A search
 * returns only one page, with the best matches first. If filters leave most of them out,
 * it stops after `MAX_ROWS_READ` too.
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
		searchSource,
		toRow,
	}: {
		/** A stream for every field the list can sort by, reading an index in that order. */
		sources: Record<
			SortableColumnId<TColumns>,
			(order: "asc" | "desc") => QueryStream<TDoc>
		>;
		/** The documents that match a search, from an index on `searchText`. */
		searchSource?: (text: string) => AsyncIterable<TDoc>;
		/**
		 * Makes the row that the browser gets and that the filters see. It runs for every
		 * document that's read, also for those the filters leave out.
		 */
		toRow: (doc: TDoc) => TRow | Promise<TRow>;
	},
) {
	if (query.search) {
		if (!searchSource)
			throw new Error("A searchable list needs a searchSource.");
		const page = await findBestMatches(
			searchSource(searchWords(query.search)),
			toRow,
			(row) => matchesFilters(config, query, row),
		);
		return { page, isDone: true, continueCursor: "", splitCursor: undefined };
	}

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
