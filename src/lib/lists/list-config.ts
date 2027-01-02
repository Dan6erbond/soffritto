import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";
import {
	createDataTableConfig,
	type DataTableConfig,
} from "#/lib/data-table-config";
import type { DataTableFeatures } from "#/lib/data-table-features";
import type {
	ColumnSelectOption,
	ColumnSortItem,
	DataTableColumnConfig,
	SortableColumnId,
} from "#/lib/data-table-types";

/** A column that Convex can filter by and the browser can show. */
export interface ListColumn<TRow> extends DataTableColumnConfig {
	/** Reads the value from a row. By default, the row's field with the column's name. */
	accessorFn?: (row: TRow) => unknown;
	/** For moments: whoever sorts by one wants the newest first. */
	sortDescFirst?: boolean;
}

/** Choices that are records, which load while someone types. */
export interface RecordOptions {
	found: ColumnSelectOption[];
	/** Those that were picked, wherever they are in the list. */
	picked: ColumnSelectOption[];
	isSearching: boolean;
	isDone: boolean;
	canLoadMore: boolean;
	loadMore: () => void;
}

/** A hook. It asks for nothing while `typed` is undefined. */
export type UseRecordOptions = (
	typed: string | undefined,
	picked: string[],
) => RecordOptions;

type ColumnOptions =
	| { options: () => ColumnSelectOption[]; useOptions?: never }
	| { options?: never; useOptions: UseRecordOptions };

declare module "#/lib/data-table-types" {
	interface DataTableColumnMeta {
		useOptions?: UseRecordOptions;
	}
}

/**
 * What a page adds to each column. It's not part of the list config, because Convex can't
 * load translated texts. They are functions, so they follow the language.
 */
export type ColumnTexts<TColumns> = {
	[K in keyof TColumns]: { header: () => string } & (TColumns[K] extends {
		variant: "select";
	}
		? ColumnOptions
		: { options?: never; useOptions?: never });
};

export interface ListConfig<TRow, TColumns>
	extends DataTableConfig<TRow, TColumns> {
	columns: Record<string, ListColumn<TRow>>;
}

/** The texts of one list, such as `InferColumnTexts<typeof userList>`. */
export type InferColumnTexts<TConfig> =
	TConfig extends ListConfig<infer _TRow, infer TColumns>
		? ColumnTexts<TColumns>
		: never;

/** Without an accessor, a column has to be a field of the row. */
type UnreadableColumns<TRow, TColumns> = {
	[K in keyof TColumns]: K extends keyof TRow
		? never
		: TColumns[K] extends { accessorFn: unknown }
			? never
			: K;
}[keyof TColumns] &
	string;

/**
 * The one declaration of a list's columns. The table in the browser and the filters in
 * Convex both read their values through it, from the same type of row.
 */
export function createListConfig<TRow>() {
	return <const TColumns extends Record<string, ListColumn<TRow>>>({
		columns,
		defaultSorting,
		searchable = false,
	}: {
		columns: TColumns;
		defaultSorting: ColumnSortItem<NoInfer<SortableColumnId<TColumns>>>[];
		/** Whether the list has a search box. Its table needs a `searchText`. */
		searchable?: boolean;
	}): [UnreadableColumns<TRow, TColumns>] extends [never]
		? ListConfig<TRow, TColumns>
		: {
				error: `The row has no "${UnreadableColumns<TRow, TColumns>}", so the column needs an accessorFn.`;
			} => {
		const config = createDataTableConfig<Record<string, unknown>>()({
			columns: Object.fromEntries(
				Object.entries<ListColumn<TRow>>(columns).map(
					([id, { variant, enableSorting }]) => [
						id,
						{ variant, enableSorting },
					],
				),
			),
			defaultSorting,
			enableGlobalFilter: searchable,
		}) as unknown as DataTableConfig<TRow, TColumns>;
		return Object.freeze({ ...config, columns }) as never;
	};
}

function accessorOf<TRow>(id: string, { accessorFn }: ListColumn<TRow>) {
	return accessorFn ?? ((row: TRow) => row[id as keyof TRow]);
}

/** What a column shows and filters by. */
export function columnValue<TRow, TColumns>(
	config: ListConfig<TRow, TColumns>,
	id: string,
	row: TRow,
) {
	return accessorOf(id, config.columns[id])(row);
}

/** How a table shows a column. */
export interface TableCell<TRow> {
	cell: (row: TRow) => ReactNode;
	/** Its share of the width, and the least it takes, in pixels. */
	size: number;
}

/** A table shows every column of its list. */
export type TableCells<TRow, TColumns> = {
	[K in keyof TColumns]: TableCell<TRow>;
};

const tableCellOf = <TRow extends RowData>({
	cell,
	size,
}: TableCell<TRow>): Partial<ColumnDef<DataTableFeatures, TRow>> => ({
	size,
	cell: ({ row }) => cell(row.original),
});

/** The columns for TanStack Table, in the current language. */
export function tableColumnsOf<TRow extends RowData, TColumns>(
	{ columns }: ListConfig<TRow, TColumns>,
	texts: ColumnTexts<TColumns>,
	cells?: TableCells<TRow, TColumns>,
): ColumnDef<DataTableFeatures, TRow>[] {
	return Object.entries(columns).map(([id, column]) => {
		const { header, options, useOptions } = texts[id as keyof TColumns];
		return {
			id,
			accessorFn: accessorOf(id, column),
			sortDescFirst: column.sortDescFirst ?? false,
			meta: { options: options?.(), useOptions, label: header() },
			...(cells && tableCellOf(cells[id as keyof TColumns])),
		};
	});
}
