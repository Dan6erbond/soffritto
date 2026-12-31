import type { Column, RowData } from "@tanstack/react-table";
import type {
	PaginatedQueryArgs,
	PaginatedQueryItem,
	PaginatedQueryReference,
} from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useMemo } from "react";
import { DataTableColumnHeader } from "#/components/data-table/data-table-column-header";
import type { DataTableFeatures } from "#/lib/data-table-features";
import {
	type ColumnTexts,
	type ListConfig,
	type TableCells,
	tableColumnsOf,
} from "#/lib/lists/list-config";
import { type ListQuery, toListQuery } from "#/lib/lists/query";
import { useDataTable } from "./use-data-table";
import { useDataTableUrlState } from "./use-data-table-url-state";
import { usePaginatedList } from "./use-paginated-list";

const defaultColumn = {
	header: <TData extends RowData>({
		column,
	}: {
		column: Column<DataTableFeatures, TData>;
	}) => <DataTableColumnHeader column={column} />,
};

/**
 * Everything a list page needs: rows filtered and sorted by what's in the address, and
 * the `table` that Dice UI's filter controls work on, whether or not a table is shown.
 */
export function useList<
	TQuery extends PaginatedQueryReference,
	TData extends PaginatedQueryItem<TQuery> & RowData,
	TColumns,
>({
	query,
	args,
	config,
	texts,
	cells,
	firstPage,
}: {
	query: TQuery;
	/** The query's own arguments, such as the workspace. */
	args: Omit<PaginatedQueryArgs<TQuery>, keyof ListQuery<TColumns>>;
	config: ListConfig<TData, TColumns>;
	/** Names and choices of the columns. Keep the same object between renders. */
	texts: ColumnTexts<TColumns>;
	/** For a `ListTable`: what it shows in each column. Keep them outside, too. */
	cells?: TableCells<TData, TColumns>;
	firstPage: FunctionReturnType<TQuery>;
}) {
	const columns = useMemo(
		() => tableColumnsOf(config, texts, cells),
		[config, texts, cells],
	);
	const queryState = useDataTableUrlState(config);
	const list = usePaginatedList(query, {
		args: {
			...args,
			...toListQuery(config, queryState.query),
		} as unknown as PaginatedQueryArgs<TQuery>,
		scope: JSON.stringify(args),
		firstPage,
	});
	const rows: TData[] = list.rows;
	const { table } = useDataTable({
		queryState,
		columns,
		data: rows,
		isFetching: list.isRefreshing,
		enableHiding: false,
		defaultColumn,
	});

	return {
		...list,
		rows,
		table,
		isFiltered:
			queryState.query.filters.length > 0 ||
			queryState.query.globalFilter.trim() !== "",
	};
}

export type List<TData> = Omit<
	ReturnType<typeof useList<PaginatedQueryReference, TData, unknown>>,
	"table"
>;
