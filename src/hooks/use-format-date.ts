import { useHydrated } from "@tanstack/react-router";
import { isToday } from "date-fns";
import { getLocale } from "#/paraglide/runtime";

/** Shows a moment, as a day by default, in the language and time zone of the reader. */
export function useFormatDate(
	options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
) {
	// The server doesn't know the time zone, so the first render has to agree on one.
	const timeZone = useHydrated() ? undefined : "UTC";
	const format = new Intl.DateTimeFormat(getLocale(), {
		...options,
		timeZone,
	});
	return (moment: number) => format.format(moment);
}

/** Shows a moment with its time, and with its day unless that's today. */
export function useFormatTime() {
	const isHydrated = useHydrated();
	return (moment: number) =>
		new Intl.DateTimeFormat(getLocale(), {
			dateStyle: isHydrated && isToday(moment) ? undefined : "medium",
			timeStyle: "short",
			timeZone: isHydrated ? undefined : "UTC",
		}).format(moment);
}
