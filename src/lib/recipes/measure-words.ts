import { foldText } from "#/lib/fold-text";
import type { Language, Localized } from "#/lib/schemas/common/localized";

interface MeasureWord {
	/** What one is called, and what several are called. */
	names: Record<Language, [one: string, several: string]>;
	/** Other ways to write it. */
	alternates?: string[];
	/** Whether the word can be glued to a food, as in "Knoblauchzehe" or "garlic clove". */
	isSuffix?: boolean;
}

/** Measures that many foods have, to recognize them in a typed line. */
export const measureWords = {
	clove: {
		names: { en: ["Clove", "Cloves"], de: ["Zehe", "Zehen"] },
		isSuffix: true,
	},
	bulb: {
		names: { en: ["Bulb", "Bulbs"], de: ["Knolle", "Knollen"] },
		isSuffix: true,
	},
	bunch: { names: { en: ["Bunch", "Bunches"], de: ["Bund", "Bund"] } },
	slice: {
		names: { en: ["Slice", "Slices"], de: ["Scheibe", "Scheiben"] },
		isSuffix: true,
	},
	sprig: {
		names: { en: ["Sprig", "Sprigs"], de: ["Zweig", "Zweige"] },
		isSuffix: true,
	},
	stalk: {
		names: { en: ["Stalk", "Stalks"], de: ["Stange", "Stangen"] },
		isSuffix: true,
	},
	// Never split off: a bay leaf is a food of its own.
	leaf: { names: { en: ["Leaf", "Leaves"], de: ["Blatt", "Blätter"] } },
	head: { names: { en: ["Head", "Heads"], de: ["Kopf", "Köpfe"] } },
	cube: { names: { en: ["Cube", "Cubes"], de: ["Würfel", "Würfel"] } },
	ball: { names: { en: ["Ball", "Balls"], de: ["Kugel", "Kugeln"] } },
	handful: {
		names: { en: ["Handful", "Handfuls"], de: ["Handvoll", "Handvoll"] },
	},
	dash: { names: { en: ["Dash", "Dashes"], de: ["Spritzer", "Spritzer"] } },
	drop: { names: { en: ["Drop", "Drops"], de: ["Tropfen", "Tropfen"] } },
	can: {
		names: { en: ["Can", "Cans"], de: ["Dose", "Dosen"] },
		alternates: ["tin", "tins"],
	},
	jar: { names: { en: ["Jar", "Jars"], de: ["Glas", "Gläser"] } },
	tub: { names: { en: ["Tub", "Tubs"], de: ["Becher", "Becher"] } },
	portion: {
		names: { en: ["Portion", "Portions"], de: ["Portion", "Portionen"] },
		alternates: ["serving", "servings"],
	},
	bag: { names: { en: ["Bag", "Bags"], de: ["Beutel", "Beutel"] } },
	bottle: { names: { en: ["Bottle", "Bottles"], de: ["Flasche", "Flaschen"] } },
	package: {
		names: { en: ["Package", "Packages"], de: ["Packung", "Packungen"] },
		alternates: [
			"pack",
			"packs",
			"pkg",
			"pkg.",
			"Pck",
			"Pck.",
			"Pkt",
			"Pkt.",
			"Päckchen",
		],
	},
} satisfies Record<string, MeasureWord>;

export type MeasureWordId = keyof typeof measureWords;

const words: Record<string, MeasureWord> = measureWords;

/** The name of a measure that a food doesn't have yet, in every language. */
export function measureNameOf(id: MeasureWordId): Localized<string> {
	const { en, de } = words[id].names;
	return { en: en[0], de: de[0] };
}

/** What several of a measure are called, or its own name if it's no common word. */
export function severalOf(name: string, language: Language) {
	const wanted = foldText(name);
	const word = Object.values(words).find(
		({ names }) => foldText(names[language][0]) === wanted,
	);
	return word?.names[language][1] ?? name;
}

/** Every way to write a measure. */
export function spellingsOf({ names, alternates = [] }: MeasureWord) {
	return [...Object.values(names).flat(), ...alternates];
}
