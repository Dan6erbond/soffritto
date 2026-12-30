import { z } from "zod";

declare module "@tanstack/react-router" {
	interface StaticDataRouteOption {
		/** Names the page in the breadcrumbs and the browser tab. */
		crumb?: () => string;
	}
}

type Match = {
	pathname: string;
	staticData: { crumb?: () => string };
	loaderData?: unknown;
};

const loadedNameSchema = z.object({ crumb: z.string() });

/**
 * The names of the open pages, outermost first. A fixed name is the `crumb` in the
 * route's `staticData`. One that comes from data is the `crumb` its loader returns.
 */
export function crumbsOf(matches: readonly Match[]) {
	return matches.flatMap(({ pathname, staticData, loaderData }) => {
		const loaded = loadedNameSchema.safeParse(loaderData).data;
		const crumb = loaded?.crumb ?? staticData.crumb?.();
		return crumb ? [{ pathname, crumb }] : [];
	});
}

/** The text of the browser tab, such as "Settings · Our Kitchen · Soffritto". */
export const pageTitle = (matches: readonly Match[]) =>
	["Soffritto", ...crumbsOf(matches).map(({ crumb }) => crumb)]
		.reverse()
		.join(" · ");
