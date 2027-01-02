import type { ReadLine } from "./read-line";

/** Says how an ingredient is, but not which one, as in "fresh basil". */
const describingWord =
	/^(?:\p{L}+(?:ed|ly)|fresh|ripe|extra|virgin|extra[- ]virgin|raw|cold|warm|hot|lean|fine|coarse|plain|organic|kosher|sea|whole|all-purpose|bread|full-fat|low-fat|low-sodium|good-quality|free-range|skinless|boneless|neutral|heavy)$/iu;

/** In German only nouns are capitalized, so what comes before them describes them. */
const isDescribing = (word: string) =>
	describingWord.test(word) || /^[\p{Ll}-]+(?:e|en|er|es|em)$/u.test(word);

/**
 * The same line without the words that describe its ingredient, which move to the note,
 * from the closest name to the shortest: "festkochende Kartoffeln" can mean "Kartoffeln".
 */
export function guessNames(line: ReadLine): ReadLine[] {
	const words = line.name.split(/\s+/);
	const first = words.findIndex(
		(word, index) => index === words.length - 1 || !isDescribing(word),
	);
	return Array.from({ length: Math.max(first, 0) }, (_, index) => {
		const described = words.slice(0, index + 1).join(" ");
		return {
			...line,
			name: words.slice(index + 1).join(" "),
			note: [described, line.note].filter(Boolean).join(", "),
			split: undefined,
		};
	});
}
