import { mapValues, uniq } from "es-toolkit";
import { parseIngredient, type UnitOfMeasure } from "parse-ingredient";
import { usesDecimalComma } from "#/lib/amounts";
import type { Unit } from "#/lib/schemas/common/amount";
import { type MeasureWordId, measureWords, spellingsOf } from "./measure-words";

/** What a line such as "2 onions, sliced" says. Whatever isn't clear stays in the name. */
export interface ReadLine {
	/** Without a unit and a measure, it counts pieces. */
	amount?: { value: number; unit?: Unit; measure?: MeasureWordId };
	name: string;
	note?: string;
	isOptional: boolean;
	/** For "garlic cloves", if the workspace has no food of that name: cloves of garlic. */
	split?: { name: string; measure: MeasureWordId };
}

/** Our units under the ids of the library, and how people write them in German. */
const units: Record<
	string,
	{ unit: Unit; times?: number; alternates?: string[] }
> = {
	gram: { unit: "g", alternates: ["Gramm", "gr", "gr."] },
	kilogram: { unit: "kg", alternates: ["Kilo", "Kilogramm"] },
	milliliter: { unit: "ml", alternates: ["Milliliter", "millilitre"] },
	centiliter: { unit: "cl", alternates: ["cl", "Zentiliter"] },
	deciliter: { unit: "dl", alternates: ["Deziliter", "decilitre"] },
	liter: { unit: "l", alternates: ["L", "Liter", "litre", "litres"] },
	teaspoon: { unit: "tsp", alternates: ["TL", "TL.", "Tl", "Teelöffel"] },
	tablespoon: {
		unit: "tbsp",
		alternates: ["EL", "EL.", "El", "Esslöffel", "Essl."],
	},
	cup: { unit: "cup", alternates: ["Tasse", "Tassen"] },
	pint: { unit: "cup", times: 2 },
	quart: { unit: "cup", times: 4 },
	ounce: { unit: "oz" },
	pound: { unit: "lb" },
	"fluid ounce": { unit: "fl_oz" },
	pinch: { unit: "pinch", alternates: ["Prise", "Prisen", "Msp", "Msp."] },
	piece: { unit: "piece", alternates: ["Stück", "Stücke", "Stk", "Stk."] },
	dozen: { unit: "piece", times: 12, alternates: ["Dutzend"] },
};

/** With the spellings that the library knows, which it would forget otherwise. */
const libraryAlternates: Record<string, string[]> = {
	gram: ["g", "g.", "gram", "grams"],
	kilogram: ["kg", "kg.", "kilogram", "kilograms"],
	milliliter: ["ml", "mL", "ml.", "mL.", "milliliter", "milliliters"],
	deciliter: ["dl", "dl.", "deciliter", "deciliters"],
	liter: ["l", "l.", "liter", "liters"],
	teaspoon: ["tsp", "tsp.", "t", "teaspoon", "teaspoons"],
	tablespoon: ["tbsp", "tbsp.", "Tbsp", "T", "tablespoon", "tablespoons"],
	cup: ["c", "c.", "C", "cup", "cups"],
	pinch: ["pinch", "pinches"],
	piece: ["piece", "pieces", "pc", "pc.", "pcs", "pcs."],
	dozen: ["dz", "dz.", "dozen"],
};

const uomOf = (spellings: string[]): UnitOfMeasure => ({
	short: spellings[0],
	plural: spellings[1] ?? spellings[0],
	alternates: uniq(spellings.flatMap((word) => [word, word.toLowerCase()])),
});

const additionalUOMs: Record<string, UnitOfMeasure> = {
	...Object.fromEntries(
		Object.entries(units).flatMap(([id, { alternates }]) =>
			alternates
				? [[id, uomOf([...(libraryAlternates[id] ?? []), ...alternates])]]
				: [],
		),
	),
	...mapValues(measureWords, (word) => uomOf(spellingsOf(word))),
};

const isMeasureWord = (id: string): id is MeasureWordId => id in measureWords;

const bullet = /^\s*[-–—•*▢☐·]+\s+/;
const thousands = /\b(\d{1,3})\.(\d{3})(?=\s*(?:g|ml)\b)/;
/** As in "1 and 1/4 cups". */
const andFraction = /^(\d+)\s+(?:and|und|&)\s+(?=\d+\/\d|\p{No})/iu;
const halfWord = /^(?:half an? |half |(?:eine?[nrs]? )?halbe[nrs]? )/i;
const oneWord =
	/^(?:an? |one |eine?[nmrs]? )(?!few |little |bit |paar |wenig |bisschen )/i;
const vagueWord =
	/^(some|a few|a little|a bit of|etwas|ein paar|einige|ein wenig|ein bisschen)\s+/i;
const times = /^(\d+)\s*[x×]\s*(?=\d)/i;
const sizeWord =
	/^((?:extra[- ])?(?:large|medium|small)(?:[- ]sized)?|große?[nrs]?|kleine?[nrs]?|mittelgroße?[nrs]?|mittlere?[nrs]?)\s+/i;
const lastWords =
	/[\s,]+(to taste|for serving|to serve|for garnish|nach geschmack|nach belieben|zum servieren|zum garnieren)$/i;
/** As in "1 cup plus 2 tbsp flour" and "oil plus a little extra for frying". */
const plusAmount = /^((?:plus|\+)\s+[\d\p{No}/.,\s]+\p{L}+\.?)\s+/iu;
const plusMore = /,?\s+((?:plus|\+)\s+(?:a |some |extra |more |etwas ).+)$/i;
const optionalWord = /[\s,]*\(?\b(?:optional|nach wunsch)\b\)?/i;
const parentheses = /\s*\(([^()]*)\)/g;
const commaBeforeNote = /,(?!\d)/;

/** Glued to a food, as in "Knoblauchzehen", or after it, as in "garlic cloves". */
const suffixes = Object.entries(measureWords).flatMap(([id, word]) =>
	"isSuffix" in word
		? [
				{
					id: id as MeasureWordId,
					pattern: new RegExp(
						`^(.{3,}?)(?:[\\s-]+(?:${word.names.en.join("|")})|[\\s-]*(?:${word.names.de.join("|")}))$`,
						"i",
					),
				},
			]
		: [],
);

function splitMeasureOff(name: string) {
	for (const { id, pattern } of suffixes) {
		const food = pattern.exec(name)?.[1];
		if (food) return { name: food, measure: id };
	}
}

/** Makes the start of a line a number that the library knows. */
function withDigits(text: string) {
	return text
		.replace(bullet, "")
		.trim()
		.replace(thousands, "$1$2")
		.replace(andFraction, "$1 ")
		.replace(halfWord, "0.5 ")
		.replace(oneWord, "1 ");
}

/** Reads one line of an ingredient list, in English or German. */
export function readLine(typed: string): ReadLine {
	const notes: string[] = [];
	let text = withDigits(typed);
	const factor = Number(times.exec(text)?.[1] ?? 1);
	text = text.replace(times, "");
	const isOptional = optionalWord.test(text);
	text = text.replace(optionalWord, "");

	const [parsed] = parseIngredient(text, {
		additionalUOMs,
		decimalSeparator: usesDecimalComma(/\d[\d.,]*/.exec(text)?.[0] ?? "")
			? ","
			: ".",
		leadingQuantityPrefixes: [
			"about",
			"approx.",
			"circa",
			"ca.",
			// As text they would also match "caster sugar" and "etwas".
			/ca\s+/iu,
			/etwa\s+/iu,
		],
		rangeSeparators: ["to", "or", "bis", "oder"],
		descriptionStripPrefixes: ["of", "von"],
		round: false,
	});
	if (!parsed) return { name: "", isOptional };
	const { quantity, quantity2, unitOfMeasureID, unitOfMeasure } = parsed;
	let name = parsed.description;

	const known = unitOfMeasureID ? units[unitOfMeasureID] : undefined;
	const measure =
		unitOfMeasureID && isMeasureWord(unitOfMeasureID)
			? unitOfMeasureID
			: undefined;
	// A unit that we don't have belongs to the name again.
	if (unitOfMeasure && !known && !measure) name = `${unitOfMeasure} ${name}`;
	if (quantity2) notes.push(`${quantity}–${quantity2}`);

	const moveToNote = (pattern: RegExp) => {
		const found = pattern.exec(name)?.[1];
		const rest = name.replace(pattern, "");
		if (!found || !rest.trim()) return;
		notes.push(found.trim());
		name = rest;
	};
	moveToNote(plusAmount);
	moveToNote(vagueWord);
	moveToNote(sizeWord);
	for (const [, inside] of name.matchAll(parentheses)) notes.push(inside);
	name = name.replace(parentheses, "");
	moveToNote(plusMore);
	moveToNote(lastWords);
	const [beforeComma, ...afterComma] = name.split(commaBeforeNote);
	if (beforeComma.trim()) {
		name = beforeComma;
		notes.push(afterComma.join(",").trim());
	}
	name = name.trim();

	// Nothing is left out, not even a line that only has an amount.
	if (!name) return { name: typed.trim(), isOptional };
	return {
		amount: quantity
			? {
					value: quantity * factor * (known?.times ?? 1),
					...(known && { unit: known.unit }),
					...(measure && { measure }),
				}
			: undefined,
		name,
		note: notes.filter(Boolean).join(", ") || undefined,
		isOptional,
		split: unitOfMeasureID ? undefined : splitMeasureOff(name),
	};
}
