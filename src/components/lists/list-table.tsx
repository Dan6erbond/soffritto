import type { RowData } from "@tanstack/react-table";
import type { ComponentProps } from "react";
import { DataTable } from "#/components/data-table/data-table";
import { ListFrame } from "./list-view";

type ListTableProps<TRow extends RowData> = Omit<
	ComponentProps<typeof ListFrame<TRow>>,
	"children" | "list"
> & {
	/** Says what the table shows, for screen readers. */
	label: string;
	list: ComponentProps<typeof ListFrame<TRow>>["list"] &
		Pick<ComponentProps<typeof DataTable<TRow>>, "table">;
};

/**
 * The rows of `useList` as a table, for lists where people compare columns. The list
 * needs `cells`. A row opens through a `StretchedLink` in one of them.
 */
export function ListTable<TRow extends RowData>({
	label,
	...props
}: ListTableProps<TRow>) {
	return (
		<ListFrame {...props}>
			<DataTable
				table={props.list.table}
				aria-label={label}
				// Dice UI positions every cell, and a stretched link would stop at its own.
				className="[&_tbody>tr]:relative [&_tbody>tr>*]:static!"
			/>
		</ListFrame>
	);
}
