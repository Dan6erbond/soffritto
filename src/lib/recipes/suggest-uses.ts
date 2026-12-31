import { foldText } from "#/lib/fold-text";
import { isPluralOf } from "#/lib/food";

const wordsOf = (text: string) => foldText(text).match(/\p{L}+/gu) ?? [];

const isSameWord = (one: string, other: string) =>
	one === other || isPluralOf(one, other) || isPluralOf(other, one);

/** Where a name of several words starts in a text, or -1. */
const findName = (text: string[], name: string[]) =>
	name.length === 0
		? -1
		: text.findIndex((_, start) =>
				name.every((word, index) => {
					const said = text[start + index];
					return said !== undefined && isSameWord(said, word);
				}),
			);

/** Shorter ones, such as "Ei" in "Reis", are in too many words by accident. */
const MIN_ENDING = 4;

/** Whether a text calls a food by the end of its name, as "flour" or "Mehl" for "Weizenmehl". */
function isShortFor(said: string, name: string[]) {
	const last = name.at(-1);
	if (!last) return false;
	if (name.length > 1 && isSameWord(said, last)) return true;
	return (
		said.length >= MIN_ENDING &&
		said.length < last.length &&
		last.endsWith(said)
	);
}

const everythingElse =
	/\b(?:(?:remaining|other|rest of the) ingredients|(?:restlichen|übrigen) zutaten)\b/i;
const half = /^(?:half|halfte|halbe[nrs]?)$/;

export interface SuggestedUse {
	lineId: string;
	/** Only if the text says it. Otherwise the step takes what the others leave. */
	isHalf: boolean;
}

/**
 * Which ingredients each step uses, because its text names them. An unclear name, such as
 * "oil" with two kinds of it in the recipe, suggests nothing.
 */
export function suggestUses(
	texts: string[],
	lines: { id: string; names: string[] }[],
): SuggestedUse[][] {
	const known = lines.map(({ id, names }) => ({
		id,
		names: names.map(wordsOf),
	}));
	const used = new Set<string>();
	return texts.map((text) => {
		const words = wordsOf(text);
		const found = new Map<string, number>();
		for (const { id, names } of known) {
			const place = Math.max(...names.map((name) => findName(words, name)));
			if (place >= 0) found.set(id, place);
		}
		const isNamed = (word: string) =>
			known.some(({ names }) =>
				names.some((name) => name.length === 1 && isSameWord(word, name[0])),
			);
		for (const [place, word] of words.entries()) {
			if (isNamed(word)) continue;
			const meant = known.filter(({ names }) =>
				names.some((name) => isShortFor(word, name)),
			);
			if (meant.length === 1 && !found.has(meant[0].id)) {
				found.set(meant[0].id, place);
			}
		}
		if (everythingElse.test(text)) {
			for (const { id } of known) {
				if (!used.has(id) && !found.has(id)) found.set(id, -1);
			}
		}
		for (const id of found.keys()) used.add(id);
		return known.flatMap(({ id }) => {
			const place = found.get(id);
			if (place === undefined) return [];
			const before = words.slice(Math.max(0, place - 3), Math.max(0, place));
			return [{ lineId: id, isHalf: before.some((word) => half.test(word)) }];
		});
	});
}
