import { maxBy } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import { isPluralOf } from "#/lib/food";
import { type ReadLine, readLine } from "./read-line";

const word = /\p{L}+/gu;
const wordsOf = (text: string) => (text.match(word) ?? []).map(foldText);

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
/** A number and what it counts, right before a name, but not the end of "2-3". */
const amountBefore =
	/(?<![\d.,/–-])(?:(?:\d+\s?)?\p{No}|(?:\d+\s)?\d[\d.,/]*)\s*(?:\p{L}+\.?\s+){0,4}$/u;
const filler = /(?<!\p{L})(?:of|the|von|vom|der|des|dem)\s+/giu;

/** What a text such as "100 g of the flour" says before the name at a place in it. */
function readAmount(text: string, start: number, name: string) {
	const [said] = amountBefore.exec(text.slice(0, start)) ?? [];
	if (!said) return undefined;
	const read = readLine(said.replace(filler, "") + name);
	// Anything more is about something else, as in "5 minutes" or "1 tbsp oil and".
	return read.name === name ? read.amount : undefined;
}

const half = /^(?:half|halfte|halbe[nrs]?)$/;

export interface SuggestedUse {
	lineId: string;
	/** Only if the text says one of these. Otherwise the step takes what the others leave. */
	amount?: ReadLine["amount"];
	/** The part of the whole amount, such as 0.5. */
	share?: number;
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
		const spoken = [...text.matchAll(word)];
		const words = spoken.map(([said]) => foldText(said));
		/** Where the name of a line is, and how many words it has. */
		const found = new Map<string, { place: number; length: number }>();
		for (const { id, names } of known) {
			const places = names.map((name) => ({
				place: findName(words, name),
				length: name.length,
			}));
			const named = maxBy(places, ({ place }) => place);
			if (named && named.place >= 0) found.set(id, named);
		}
		const isNamed = (word: string) =>
			known.some(({ names }) =>
				names.some((name) => name.length === 1 && isSameWord(word, name[0])),
			);
		for (const [place, said] of words.entries()) {
			if (isNamed(said)) continue;
			const meant = known.filter(({ names }) =>
				names.some((name) => isShortFor(said, name)),
			);
			if (meant.length === 1 && !found.has(meant[0].id)) {
				found.set(meant[0].id, { place, length: 1 });
			}
		}
		if (everythingElse.test(text)) {
			for (const { id } of known) {
				if (!used.has(id) && !found.has(id))
					found.set(id, { place: -1, length: 0 });
			}
		}
		for (const id of found.keys()) used.add(id);
		return known.flatMap(({ id }) => {
			const named = found.get(id);
			if (!named) return [];
			const { place, length } = named;
			if (place < 0) return [{ lineId: id }];
			const start = spoken[place].index;
			const last = spoken[place + length - 1];
			const name = text.slice(start, last.index + last[0].length);
			const amount = readAmount(text, start, name);
			if (amount) return [{ lineId: id, amount }];
			const before = words.slice(Math.max(0, place - 3), place);
			const isHalf = before.some((word) => half.test(word));
			return [{ lineId: id, share: isHalf ? 0.5 : undefined }];
		});
	});
}
