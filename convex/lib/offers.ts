import type { PaginationResult } from "convex/server";
import { foldText } from "#/lib/fold-text";
import type { OfferArgs, PaginationOpts } from "#/lib/lists/query";
import { searchWords } from "./lists";

type PagedQuery<TDoc> = {
	paginate: (opts: PaginationOpts) => Promise<PaginationResult<TDoc>>;
};

/** Names can differ in case and accents only, so a few records can share one. */
const MAX_NAMESAKES = 10;

/**
 * One page of what a picker offers. Without a text, that's everything. With one, those
 * with exactly this name come first, so that the first page tells whether there are any.
 */
export async function pageOfOffers<TDoc extends { _id: string }>(
	{ text, paginationOpts }: OfferArgs,
	{
		all,
		search,
		named,
	}: {
		all: () => PagedQuery<TDoc>;
		/** A query of an index on `searchText`. */
		search: (words: string) => PagedQuery<TDoc>;
		/** Those whose name is this, as `foldText` makes it. */
		named: (name: string) => { take: (count: number) => Promise<TDoc[]> };
	},
) {
	const words = searchWords(text);
	const { page, isDone, continueCursor, splitCursor } = await (words
		? search(words)
		: all()
	).paginate(paginationOpts);
	const paging = {
		isDone,
		continueCursor,
		splitCursor: splitCursor ?? undefined,
	};
	if (!words) return { ...paging, page };

	const namesakes = await named(foldText(text.trim())).take(MAX_NAMESAKES);
	const others = page.filter(
		({ _id }) => !namesakes.some((namesake) => namesake._id === _id),
	);
	const isFirst = paginationOpts.cursor === null;
	return { ...paging, page: isFirst ? [...namesakes, ...others] : others };
}
