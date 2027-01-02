import type { Column, RowData } from "@tanstack/react-table";
import { uniqBy } from "es-toolkit";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import {
	Faceted,
	FacetedContent,
	FacetedEmpty,
	FacetedGroup,
	FacetedInput,
	FacetedItem,
	FacetedItemIndicator,
	FacetedList,
	FacetedTrigger,
	FacetedValue,
} from "#/components/ui/faceted";
import { getColumnLabel } from "#/lib/column-label";
import type { DataTableFeatures } from "#/lib/data-table-features";
import type {
	ColumnFilterItem,
	ColumnSelectOption,
} from "#/lib/data-table-types";
import type { UseRecordOptions } from "#/lib/lists/list-config";
import { m } from "#/paraglide/messages";
import { LoadMore } from "./list-view";

interface RecordFilterValueProps<TRow extends RowData> {
	filter: ColumnFilterItem;
	column: Column<DataTableFeatures, TRow>;
	inputId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onFilterUpdate: (
		filterId: string,
		updates: Pick<ColumnFilterItem, "value">,
	) => void;
	useOptions: UseRecordOptions;
}

/** The choices of a filter by records, which it searches for and loads page by page. */
export function RecordFilterValue<TRow extends RowData>({
	filter,
	column,
	inputId,
	open,
	onOpenChange,
	onFilterUpdate,
	useOptions,
}: RecordFilterValueProps<TRow>) {
	const multiple =
		filter.operator === "inArray" || filter.operator === "notInArray";
	const values = [filter.value].flat().filter(Boolean);
	const [typed, setTyped] = useState("");
	const { found, picked, isSearching, isDone, ...paging } = useOptions(
		open ? typed : undefined,
		values,
	);
	/** Picked before the list was opened. What someone ticks now stays in its place. */
	const [first, setFirst] = useState<ColumnSelectOption[]>([]);
	const byValue = ({ value }: ColumnSelectOption) => value;
	const options = typed.trim() ? found : uniqBy([...first, ...found], byValue);

	return (
		<Faceted
			open={open}
			onOpenChange={(next) => {
				setTyped("");
				if (next) setFirst(picked);
				onOpenChange(next);
			}}
			value={multiple ? values : values[0]}
			onValueChange={(value) =>
				onFilterUpdate(filter.filterId, { value: value ?? "" })
			}
			items={uniqBy([...picked, ...options], byValue)}
			multiple={multiple}
		>
			<FacetedTrigger
				render={
					<Button
						id={inputId}
						aria-label={m.filter_value({ field: getColumnLabel(column) })}
						variant="outline"
						className="w-full"
					/>
				}
			>
				<FacetedValue placeholder={m.filter_option_pick()} />
			</FacetedTrigger>
			<FacetedContent className="w-50" shouldFilter={false}>
				<FacetedInput
					placeholder={m.filter_option_search()}
					value={typed}
					onValueChange={setTyped}
				/>
				<FacetedList>
					<FacetedEmpty>
						{isSearching ? m.searching() : m.filter_option_none()}
					</FacetedEmpty>
					<FacetedGroup>
						{options.map(({ value, label }) => (
							<FacetedItem key={value} value={value}>
								<bdi className="flex-1 truncate">{label}</bdi>
								<FacetedItemIndicator />
							</FacetedItem>
						))}
					</FacetedGroup>
					{!isDone && <LoadMore list={paging} />}
				</FacetedList>
			</FacetedContent>
		</Faceted>
	);
}
