import type { PaginatedQueryArgs } from "convex/react";
import type { FunctionReference, PaginationResult } from "convex/server";
import { useDebounceValue } from "usehooks-ts";
import { foldText } from "#/lib/fold-text";
import { MAX_SEARCH_LENGTH, type OfferArgs } from "#/lib/lists/query";
import type { Localized } from "#/lib/schemas/common/localized";
import { useLocalized } from "./use-localized";
import { usePaginatedList } from "./use-paginated-list";

/** A record that a picker offers. */
interface Offered {
	_id: string;
	name: string | Localized<string>;
}

/** A query whose arguments extend `offerArgsSchema`. */
export type OfferQuery<
	TArgs = Record<string, unknown>,
	TItem extends Offered = Offered,
> = FunctionReference<
	"query",
	"public",
	TArgs & OfferArgs,
	Omit<PaginationResult<TItem>, "splitCursor" | "pageStatus"> & {
		splitCursor?: string;
	}
>;

/**
 * The records that a picker offers for what someone types, a page at a time. It asks for
 * nothing while `typed` is undefined.
 */
export function useRecordSearch<TArgs, TItem extends Offered>(
	query: OfferQuery<TArgs, TItem>,
	args: Omit<NoInfer<TArgs>, keyof OfferArgs>,
	typed: string | undefined,
) {
	const localize = useLocalized();
	const text = typed?.trim().slice(0, MAX_SEARCH_LENGTH);
	const [searched] = useDebounceValue(text, 150);
	const { rows, isRefreshing, ...paging } = usePaginatedList(query, {
		args:
			searched === undefined
				? "skip"
				: ({ ...args, text: searched } as unknown as PaginatedQueryArgs<
						typeof query
					>),
		scope: JSON.stringify(args),
	});
	const isSearching = isRefreshing || searched !== text;

	const nameOf = ({ name }: Offered) =>
		foldText((typeof name === "string" ? name : localize(name)?.value) ?? "");
	const wanted = foldText(text ?? "");
	return {
		...paging,
		isSearching,
		// Someone who types fast and presses Enter must not pick from the last results.
		found: isSearching
			? rows.filter((row) => nameOf(row).includes(wanted))
			: rows,
		/** Only right when `isSearching` is over. The first page holds all of these. */
		hasExactMatch: rows.some((row) => nameOf(row) === wanted),
	};
}
