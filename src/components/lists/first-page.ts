import { convexQuery } from "@convex-dev/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type { PaginatedQueryArgs, PaginatedQueryReference } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { DataTableConfig } from "#/lib/data-table-config";
import { type ListQuery, PAGE_SIZE, toListQuery } from "#/lib/lists/query";
import { toSearchParams } from "#/lib/lists/search-params";

/**
 * Loads the first page of a list in a route's loader, with the filters in the address.
 * Give the route `shouldReload: false`: after that, `useList` follows the address.
 */
export function loadFirstPage<
	TQuery extends PaginatedQueryReference,
	TData,
	TColumns,
>(
	queryClient: QueryClient,
	{
		query,
		args,
		config,
		location,
	}: {
		query: TQuery;
		args: Omit<PaginatedQueryArgs<TQuery>, keyof ListQuery<TColumns>>;
		config: DataTableConfig<TData, TColumns>;
		location: { search: object };
	},
) {
	const search = toSearchParams(location.search as Record<string, unknown>);
	const firstPageArgs = {
		...args,
		...toListQuery(config, config.parse(search)),
		paginationOpts: { numItems: PAGE_SIZE, cursor: null },
	};
	return queryClient.ensureQueryData(
		convexQuery(query as PaginatedQueryReference, firstPageArgs),
	) as Promise<FunctionReturnType<TQuery>>;
}
