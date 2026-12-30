import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import Cookies from "js-cookie";
import { z } from "zod";

const year = 365;

/**
 * Preferences that the server needs for the first page. A value that doesn't fit
 * the schema counts as missing.
 */
const preferences = {
	/** The slug of the workspace that `/` opens. */
	lastWorkspace: {
		cookie: "last_workspace",
		schema: z.string(),
		fallback: "",
		days: year,
	},
} satisfies Record<
	string,
	{ cookie: string; schema: z.ZodType; fallback: unknown; days: number }
>;

type Preferences = typeof preferences;
export type PreferenceName = keyof Preferences;
export type Preference<Name extends PreferenceName> = z.output<
	Preferences[Name]["schema"]
>;

const readCookie = createIsomorphicFn()
	.server((name: string) => getCookie(name))
	.client((name: string) => Cookies.get(name));

export function readPreference<Name extends PreferenceName>(
	name: Name,
): Preference<Name> {
	const { cookie, schema, fallback } = preferences[name];
	const { data = fallback } = schema.safeParse(readCookie(cookie));
	return data as Preference<Name>;
}

/** Only in the browser. */
export function writePreference<Name extends PreferenceName>(
	name: Name,
	value: Preference<Name>,
) {
	const { cookie, days } = preferences[name];
	Cookies.set(cookie, value, { expires: days, sameSite: "lax" });
}
