import { type DayPickerLocale, de, enGB } from "react-day-picker/locale";
import type {
	ColumnFilterItem,
	FilterOperator,
	FilterVariant,
	JoinOperator,
} from "#/lib/data-table-types";
import { getFilterDates, getFilterOperators } from "#/lib/data-table-utils";
import { m } from "#/paraglide/messages";
import { getLocale, type Locale } from "#/paraglide/runtime";

const texts: Record<FilterOperator, () => string> = {
	iLike: m.operator_contains,
	notILike: m.operator_contains_not,
	eq: m.operator_is,
	ne: m.operator_is_not,
	inArray: m.operator_any_of,
	notInArray: m.operator_none_of,
	isEmpty: m.operator_empty,
	isNotEmpty: m.operator_empty_not,
	lt: m.operator_less,
	lte: m.operator_at_most,
	gt: m.operator_more,
	gte: m.operator_at_least,
	isBetween: m.operator_between,
};

const dateTexts: Partial<typeof texts> = {
	lt: m.operator_before,
	lte: m.operator_until,
	gt: m.operator_after,
	gte: m.operator_from,
};

export function operatorText(variant: FilterVariant, operator: FilterOperator) {
	const text = variant === "date" ? dateTexts[operator] : undefined;
	return (text ?? texts[operator])();
}

export function getOperatorOptions(variant: FilterVariant) {
	return getFilterOperators(variant).map(({ value }) => ({
		value,
		label: operatorText(variant, value),
	}));
}

export function joinOperatorText(operator: JoinOperator) {
	return operator === "and" ? m.filter_join_and() : m.filter_join_or();
}

export function dateFilterText(filter: ColumnFilterItem) {
	const [start, end] = getFilterDates(filter.value);
	if (!start) return undefined;
	const format = new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium" });
	return end ? format.formatRange(start, end) : format.format(start);
}

const calendarLocales: Record<Locale, DayPickerLocale> = { en: enGB, de };

export const calendarLocale = () => calendarLocales[getLocale()];
