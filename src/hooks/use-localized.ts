import { type Localized, pickLanguage } from "#/lib/schemas/common/localized";
import { getLocale } from "#/paraglide/runtime";

/**
 * Picks the value of a localized field for the reader, together with its language. Where
 * a translation is missing, that's another language than theirs, so pass it on as `lang`.
 */
export function useLocalized() {
	const locale = getLocale();
	return <Value>(values: Localized<Value> | undefined) =>
		pickLanguage(values, locale);
}
