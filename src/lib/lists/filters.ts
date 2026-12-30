import {
	constructFilterFn,
	type FilterFn,
	filterFn_arrIncludesSome,
	filterFn_betweenInclusive,
	filterFn_empty,
	filterFn_equalsString,
	filterFn_greaterThan,
	filterFn_greaterThanOrEqualTo,
	filterFn_includesString,
	filterFn_lessThan,
	filterFn_lessThanOrEqualTo,
	filterFn_weakEquals,
	type Row,
	type TableFeatures,
} from "@tanstack/react-table";
import { getResolvedConfig } from "#/lib/data-table-config";
import type {
	ColumnFilterItem,
	FilterOperator,
	FilterVariant,
} from "#/lib/data-table-types";
import { foldText } from "#/lib/fold-text";
import { columnValue, type ListConfig } from "./list-config";
import type { ListQuery } from "./query";

type Filter = Pick<ColumnFilterItem, "operator" | "value">;
type Compare = FilterFn<TableFeatures, object>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const fold = (value: unknown) => foldText(String(value));

const equals: Compare = constructFilterFn({
	...filterFn_equalsString,
	resolveFilterValue: fold,
	resolveDataValue: fold,
});

const contains: Compare = constructFilterFn({
	...filterFn_includesString,
	resolveFilterValue: fold,
	resolveDataValue: fold,
});

const comparisons: Partial<Record<FilterOperator, Compare>> = {
	iLike: contains,
	lt: filterFn_lessThan,
	lte: filterFn_lessThanOrEqualTo,
	gt: filterFn_greaterThan,
	gte: filterFn_greaterThanOrEqualTo,
	isBetween: filterFn_betweenInclusive,
};

// TanStack Table has no functions for these.
const opposites: Partial<Record<FilterOperator, FilterOperator>> = {
	ne: "eq",
	notILike: "iLike",
	notInArray: "inArray",
	isNotEmpty: "isEmpty",
};

/** Calls a filter function for a single value, without a table around it. */
function passes(compare: Compare, stored: unknown, wanted: unknown) {
	const row = { getValue: () => stored } as unknown as Row<
		TableFeatures,
		object
	>;
	return compare(row, "", compare.resolveFilterValue?.(wanted) ?? wanted);
}

/**
 * Checks one stored value with TanStack Table's filter functions. A field with several
 * values, such as tags, passes if any of them does. "All of" is one `eq` filter per value.
 */
export function matchesFilter(
	stored: unknown,
	variant: FilterVariant,
	{ operator, value }: Filter,
): boolean {
	const opposite = opposites[operator];
	if (opposite) {
		return !matchesFilter(stored, variant, { operator: opposite, value });
	}
	if (operator === "isEmpty") return passes(filterFn_empty, stored, true);
	if (variant === "select") {
		return passes(filterFn_arrIncludesSome, [stored].flat(), [value].flat());
	}
	if (variant === "boolean") return passes(equals, stored ?? false, value);
	// TanStack Table would compare a missing value as 0.
	if (stored === undefined || stored === null) return false;
	// The server doesn't know in which time zone a moment should count as a day.
	if (variant === "date" && !DAY.test(String(stored))) {
		throw new Error(`Only days can be filtered, but the value is ${stored}.`);
	}
	const isEqual = variant === "number" ? filterFn_weakEquals : equals;
	return passes(comparisons[operator] ?? isEqual, stored, value);
}

/** Whether a row passes a list's filters. */
export function matchesFilters<TRow, TColumns>(
	config: ListConfig<TRow, TColumns>,
	{
		filters,
		joinOperator,
	}: Pick<ListQuery<TColumns>, "filters" | "joinOperator">,
	row: TRow,
) {
	const { filterVariants } = getResolvedConfig(config);
	const passes = (filter: (typeof filters)[number]) =>
		matchesFilter(
			columnValue(config, filter.id, row),
			filterVariants[filter.id],
			filter,
		);
	if (filters.length === 0) return true;
	return joinOperator === "or" ? filters.some(passes) : filters.every(passes);
}
