import type { ReactTable, RowData } from "@tanstack/react-table";
import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import { DataTableFilterMenu } from "#/components/data-table/data-table-filter-menu";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { getColumnLabel } from "#/lib/column-label";
import type { DataTableFeatures } from "#/lib/data-table-features";
import { m } from "#/paraglide/messages";

interface ListToolbarProps<TRow extends RowData> {
	table: ReactTable<DataTableFeatures, TRow, unknown>;
}

/** The filters and the sort order of a list from `useList`. */
export function ListToolbar<TRow extends RowData>({
	table,
}: ListToolbarProps<TRow>) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<DataTableFilterMenu table={table} align="start" />
			<table.Subscribe selector={(state) => state.sorting[0]}>
				{(sort) => <SortControl table={table} sort={sort} />}
			</table.Subscribe>
		</div>
	);
}

function SortControl<TRow extends RowData>({
	table,
	sort,
}: ListToolbarProps<TRow> & {
	sort: { id: string; desc: boolean } | undefined;
}) {
	if (!sort) return null;
	const items = table
		.getAllLeafColumns()
		.filter((column) => column.getCanSort())
		.map((column) => ({ value: column.id, label: getColumnLabel(column) }));

	return (
		<div className="flex items-center gap-1">
			<Select
				items={items}
				value={sort.id}
				onValueChange={(id) => id && table.setSorting([{ id, desc: false }])}
			>
				<SelectTrigger aria-label={m.sort_label()}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{items.map((item) => (
						<SelectItem key={item.value} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<IconTooltip label={sort.desc ? m.sort_ascending() : m.sort_descending()}>
				<Button
					variant="outline"
					size="icon"
					onClick={() => table.setSorting([{ id: sort.id, desc: !sort.desc }])}
				>
					{sort.desc ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
				</Button>
			</IconTooltip>
		</div>
	);
}
