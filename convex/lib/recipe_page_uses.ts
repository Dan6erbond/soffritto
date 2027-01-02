import { load } from "cheerio/slim";
import { compact, groupBy, sumBy } from "es-toolkit";
import type { RecipeDraft } from "#/lib/schemas/recipe-draft";

type Uses = NonNullable<RecipeDraft["steps"][number]["uses"]>;

/**
 * Which ingredients a page itself gives to its steps, one list per step. Data for search
 * engines has no place for that, but pages made with WP Recipe Maker can show it.
 */
export function readPageUses(
	html: string,
	counts: { lines: number; steps: number },
): Uses[] {
	const $ = load(html);
	const card = $(".wprm-recipe-container").first();
	const lineIds = card
		.find("li.wprm-recipe-ingredient")
		.toArray()
		.map((line) => $(line).attr("data-uid"));
	const steps = card
		.find("li.wprm-recipe-instruction")
		.not(".wprm-recipe-instruction-tip")
		.toArray();
	// Only then is each line and step the one at the same place in the draft.
	if (lineIds.length !== counts.lines || steps.length !== counts.steps) {
		return [];
	}
	const uses = steps.map((step) => {
		const found = $(step).find(".wprm-recipe-instruction-ingredient").toArray();
		const parts = compact(
			found.map((part) => {
				const [, id] =
					/wprm-recipe-instruction-ingredient-\d+-(\d+)/.exec(
						$(part).attr("class") ?? "",
					) ?? [];
				const line = id === undefined ? -1 : lineIds.indexOf(id);
				const percentage = Number($(part).attr("data-split-percentage"));
				return line >= 0 && { line, share: percentage / 100 || 1 };
			}),
		);
		// A step can take two parts of the same ingredient.
		return Object.values(groupBy(parts, ({ line }) => line)).map((same) => ({
			line: same[0].line,
			share: sumBy(same, ({ share }) => share),
		}));
	});
	const all = uses.flat();
	return uses.map((uses) =>
		uses.map((use) => {
			const same = all.filter(({ line }) => line === use.line);
			// The last part takes what is left, so that thirds add up too.
			const isRest =
				use === same.at(-1) && sumBy(same, ({ share }) => share) > 0.99;
			return use.share >= 1 || isRest ? { line: use.line } : use;
		}),
	);
}
