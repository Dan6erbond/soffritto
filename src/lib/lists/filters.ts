import {
	type DataTableConfig,
	getResolvedConfig,
} from "#/lib/data-table-config";
import type { ColumnFilterItem, FilterVariant } from "#/lib/data-table-types";
import type { ListQuery } from "./query";

type Filter = Pick<ColumnFilterItem, "operator" | "value">;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What an operator compares: numbers as numbers, everything else as text. */
function toComparable(value: unknown, variant: FilterVariant) {
	if (variant === "number") return Number(value);
	const text = String(value);
	// The server doesn't know in which time zone a moment should count as a day.
	if (variant === "date" && !DAY.test(text)) {
		throw new Error(`Only days can be filtered, but the value is ${text}.`);
	}
	return text.toLowerCase();
}

function isBlank(value: unknown) {
	return value === undefined || value === null || value === "";
}

/**
 * Checks one stored value. A field with several values, such as tags, passes `eq`,
 * `inArray` and `iLike` if any of them does, and the negated operators if none does.
 * "All of" is one `eq` filter per value.
 */
export function matchesFilter(
	stored: unknown,
	variant: FilterVariant,
	{ operator, value }: Filter,
) {
	const values = [variant === "boolean" ? stored === true : stored]
		.flat()
		.filter((item) => !isBlank(item))
		.map((item) => toComparable(item, variant));
	const wanted = [value]
		.flat()
		.map((item) => (isBlank(item) ? undefined : toComparable(item, variant)));
	const [first, second] = wanted;

	const some = (test: (item: string | number) => boolean) => values.some(test);
	const contains = (item: string | number) =>
		String(item).includes(String(first ?? ""));

	switch (operator) {
		case "iLike":
			return some(contains);
		case "notILike":
			return !some(contains);
		case "eq":
		case "inArray":
			return some((item) => wanted.includes(item));
		case "ne":
		case "notInArray":
			return !some((item) => wanted.includes(item));
		case "lt":
			return first !== undefined && some((item) => item < first);
		case "lte":
			return first !== undefined && some((item) => item <= first);
		case "gt":
			return first !== undefined && some((item) => item > first);
		case "gte":
			return first !== undefined && some((item) => item >= first);
		case "isBetween":
			return some(
				(item) =>
					(first === undefined || item >= first) &&
					(second === undefined || item <= second),
			);
		case "isEmpty":
			return values.length === 0;
		case "isNotEmpty":
			return values.length > 0;
	}
}

/** Whether a row passes a list's filters. */
export function matchesFilters<TData, TColumns>(
	config: DataTableConfig<TData, TColumns>,
	{
		filters,
		joinOperator,
	}: Pick<ListQuery<TColumns>, "filters" | "joinOperator">,
	row: TData,
) {
	const { filterVariants } = getResolvedConfig(config);
	const passes = (filter: (typeof filters)[number]) =>
		matchesFilter(
			row[filter.id as unknown as keyof TData],
			filterVariants[filter.id],
			filter,
		);
	if (filters.length === 0) return true;
	return joinOperator === "or" ? filters.some(passes) : filters.every(passes);
}
