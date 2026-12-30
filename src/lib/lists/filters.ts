import {
	type DataTableConfig,
	getResolvedConfig,
} from "#/lib/data-table-config";
import { matchesFilter as matchesValue } from "#/lib/data-table-filters";
import type {
	ColumnFilterItem,
	FilterOperator,
	FilterVariant,
} from "#/lib/data-table-types";
import type { ListQuery } from "./query";

type Filter = Pick<ColumnFilterItem, "operator" | "value">;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const negated: FilterOperator[] = ["ne", "notInArray", "notILike"];

function lowerCase<T>(value: T) {
	return typeof value === "string" ? value.toLowerCase() : value;
}

/**
 * Checks one stored value with Dice UI's own rules, and adds what they leave out. A
 * field with several values, such as tags, passes a filter if any of them does, and a
 * negated one if all of them do. "All of" is one `eq` filter per value.
 */
export function matchesFilter(
	stored: unknown,
	variant: FilterVariant,
	{ operator, value }: Filter,
): boolean {
	if (
		Array.isArray(stored) &&
		operator !== "isEmpty" &&
		operator !== "isNotEmpty"
	) {
		const passes = (item: unknown) =>
			matchesFilter(item, variant, { operator, value });
		return negated.includes(operator)
			? stored.every(passes)
			: stored.some(passes);
	}
	// The server doesn't know in which time zone a moment should count as a day.
	if (variant === "date" && stored != null && !DAY.test(String(stored))) {
		throw new Error(`Only days can be filtered, but the value is ${stored}.`);
	}
	if (variant === "text") {
		return matchesValue(lowerCase(stored), {
			operator,
			variant,
			value: lowerCase(value),
		});
	}
	return matchesValue(stored, { operator, variant, value });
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
