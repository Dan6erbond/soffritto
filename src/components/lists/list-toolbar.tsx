import { useHydrated } from "@tanstack/react-router";
import type { ReactTable, RowData } from "@tanstack/react-table";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search } from "lucide-react";
import { DataTableFilterMenu } from "#/components/data-table/data-table-filter-menu";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "#/components/ui/input-group";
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

/** The search, the filters and the sort order of a list from `useList`. */
export function ListToolbar<TRow extends RowData>({
	table,
}: ListToolbarProps<TRow>) {
	return (
		<div className="@container">
			<div className="flex flex-wrap items-center gap-2">
				{table.options.enableGlobalFilter && <SearchBox table={table} />}
				<DataTableFilterMenu table={table} align="start" />
				<table.Subscribe
					selector={(state) =>
						state.globalFilter?.trim() ? "search" : state.sorting[0]
					}
				>
					{(sort) =>
						sort === "search" ? (
							<BestMatch />
						) : (
							<SortControl table={table} sort={sort} />
						)
					}
				</table.Subscribe>
			</div>
		</div>
	);
}

function SearchBox<TRow extends RowData>({ table }: ListToolbarProps<TRow>) {
	const hydrated = useHydrated();
	return (
		<InputGroup className="w-full @md:w-64">
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
			<table.Subscribe selector={(state) => state.globalFilter}>
				{(search) => (
					<InputGroupInput
						type="search"
						aria-label={m.list_search()}
						placeholder={m.list_search()}
						// Text typed before React takes over the page would be lost.
						readOnly={!hydrated}
						value={search ?? ""}
						onChange={(event) => table.setGlobalFilter(event.target.value)}
					/>
				)}
			</table.Subscribe>
		</InputGroup>
	);
}

/** The only order that a search offers. */
function BestMatch() {
	const items = [{ value: "best", label: m.sort_best_match() }];
	return (
		<Select items={items} value="best" disabled>
			<SelectTrigger aria-label={m.sort_label()}>
				<SelectValue />
			</SelectTrigger>
		</Select>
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
				onValueChange={(id) => {
					if (!id) return;
					const desc = table.getColumn(id)?.columnDef.sortDescFirst ?? false;
					table.setSorting([{ id, desc }]);
				}}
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
