import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import Cookies from "js-cookie";
import { z } from "zod";
import { themes } from "./theme";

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
	theme: {
		cookie: "theme",
		schema: z.enum(themes),
		fallback: "system",
		days: year,
	},
	sidebarOpen: {
		cookie: "sidebar_open",
		schema: z.stringbool(),
		fallback: true,
		days: year,
	},
	/** Where a recipe shows its ingredients, if its steps say what they use. */
	recipeIngredients: {
		cookie: "recipe_ingredients",
		schema: z.enum(["list", "steps"]),
		fallback: "list",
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

const listeners = new Set<() => void>();

export function subscribeToPreferences(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** Only in the browser. */
export function writePreference<Name extends PreferenceName>(
	name: Name,
	value: Preference<Name>,
) {
	const { cookie, days } = preferences[name];
	const schema: z.ZodType<unknown, string> = preferences[name].schema;
	Cookies.set(cookie, z.encode(schema, value), {
		expires: days,
		sameSite: "lax",
	});
	for (const listener of listeners) listener();
}
