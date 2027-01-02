import { differenceInMinutes, intlFormatDistance } from "date-fns";
import { getLocale } from "#/paraglide/runtime";

/** How long ago a moment was, such as "5 minutes ago". The first minute is "now". */
export function relativeTime(moment: number, now: number) {
	// A moment that was just saved can be ahead of the clock of the reader.
	const isNow = differenceInMinutes(now, moment) < 1;
	return intlFormatDistance(isNow ? now : moment, now, { locale: getLocale() });
}
