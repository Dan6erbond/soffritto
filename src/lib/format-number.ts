import { getLocale } from "#/paraglide/runtime";

/** A number as people write it in the reader's language. A dash if it's unknown. */
export const formatNumber = (
	value: number | undefined,
	options?: Intl.NumberFormatOptions,
) => (value === undefined ? "–" : value.toLocaleString(getLocale(), options));
