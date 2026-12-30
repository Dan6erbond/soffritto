import { z } from "zod";

const namedPageSchema = z.object({
	pathname: z.string(),
	loaderData: z.object({ crumb: z.string() }),
});

/** The names of the open pages, outermost first, from the `crumb` of each loader. */
export function crumbsOf(matches: readonly unknown[]) {
	return matches.flatMap((match) => {
		const { data } = namedPageSchema.safeParse(match);
		return data
			? [{ pathname: data.pathname, crumb: data.loaderData.crumb }]
			: [];
	});
}

/** The text of the browser tab, such as "Settings · Our Kitchen · Soffritto". */
export const pageTitle = (matches: readonly unknown[]) =>
	["Soffritto", ...crumbsOf(matches).map(({ crumb }) => crumb)]
		.reverse()
		.join(" · ");
