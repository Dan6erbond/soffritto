import type { PaginatedQueryArgs, PaginatedQueryReference } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { usePaginatedQuery } from "convex-helpers/react/cache";
import { useState } from "react";
import { PAGE_SIZE } from "#/lib/lists/query";

/**
 * A live list that loads page by page. It shows `firstPage`, if a route's loader has it,
 * until the live rows arrive, and keeps the old rows while `args` change. Rows of
 * another `scope`, such as another workspace, are never kept.
 */
export function usePaginatedList<TQuery extends PaginatedQueryReference>(
	query: TQuery,
	{
		args,
		scope,
		firstPage,
	}: {
		args: PaginatedQueryArgs<TQuery> | "skip";
		scope: string;
		firstPage?: FunctionReturnType<TQuery>;
	},
) {
	const live = usePaginatedQuery(query, args, {
		initialNumItems: PAGE_SIZE,
		customPagination: true,
	});
	const isRefreshing = live.status === "LoadingFirstPage";
	const isDone = live.status === "Exhausted";

	const [kept, setKept] = useState<{
		scope: string;
		rows: typeof live.results;
		isDone: boolean;
	}>();
	if (
		!isRefreshing &&
		(kept?.rows !== live.results || kept.isDone !== isDone)
	) {
		setKept({ scope, rows: live.results, isDone });
	}
	const old =
		kept?.scope === scope
			? kept
			: {
					rows: (firstPage?.page ?? []) as typeof live.results,
					isDone: firstPage?.isDone ?? false,
				};

	return {
		rows: isRefreshing ? old.rows : live.results,
		isDone: isRefreshing ? old.isDone : isDone,
		isRefreshing,
		canLoadMore: live.status === "CanLoadMore",
		loadMore: () => live.loadMore(PAGE_SIZE),
	};
}
