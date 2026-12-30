import { useHydrated } from "@tanstack/react-router";
import { getLocale } from "#/paraglide/runtime";

/** Shows a moment as a day, in the language and time zone of the reader. */
export function useFormatDate() {
	// The server doesn't know the time zone, so the first render has to agree on one.
	const timeZone = useHydrated() ? undefined : "UTC";
	const format = new Intl.DateTimeFormat(getLocale(), {
		dateStyle: "medium",
		timeZone,
	});
	return (moment: number) => format.format(moment);
}
