import { maxBy, sumBy } from "es-toolkit";
import { parseNumber } from "#/lib/amounts";
import type { StepKind } from "#/lib/schemas/recipe";

const number = String.raw`\d+(?:[.,]\d+)?(?:\s?[½¼¾]|\s\d\/\d)?|[½¼¾]`;
const hours = String.raw`(?:hours?|hrs?\.?|h|stunden?|std\.?)`;
const minutes = String.raw`(?:minutes?|mins?\.?|minuten?|min\.?)`;
/** Of "30 to 40 minutes", the longer time counts. */
const duration = new RegExp(
	String.raw`(\b(?:every|after|alle|nach)\s+(?:etwa\s+|about\s+)?)?(?:(?:${number})\s*(?:-|–|to|or|bis|oder)\s*)?(${number})[\s-]*(?:(${hours})|${minutes})(?![\p{L}\d])(\s+(?:per|on each|each|pro|je|auf jeder)\s+(?:side|seite))?`,
	"giu",
);

/** What people write in words. */
const inDigits = (text: string) =>
	text
		.replace(/\b(?:half an hour|eine[rn]? halbe[n]? stunde)\b/gi, "30 min")
		.replace(/\b(?:an|one|eine[r]?) (hour|stunde)\b/gi, "1 $1");

// The start of a word is enough, because both languages change the end.
const restWord =
	/(?<!\p{L})(?:rest(?!lich| of| der| des)|chill|cool|refrigerat|rise|prove|proof|soak|freeze|stand|set aside|ruhen|kühl|kalt|gehen|ziehen|quellen|einweich|abkühl|auskühl|gefrier|stehen)/giu;
const marinateWord = /(?<!\p{L})(?:marinat|marinier)/giu;
const bakeWord =
	/(?<!\p{L})(?:bak(?:e|ing)|(?:über)?back(?:en|t|zeit|ofen)|bäckt|(?:über)?gebacken)/giu;
const cookWord =
	/(?<!\p{L})(?:cook|boil|simmer|fry|fries|roast|grill|saut|steam|toast|brown|melt|koch|gekocht|köchel|brat|brät|gebraten|röst|dünst|dämpf|schmor|erhitz|anschwitz|frittier|gar)/giu;

/** The kind that the word closest to a place in a text stands for. */
function kindAt(text: string, place: number): StepKind | undefined {
	// What comes after the time doesn't say what it's for.
	const said = text.replace(/\b(?:before|bevor)\b.*/i, "");
	const found = (
		[
			["rest", restWord],
			["marinate", marinateWord],
			["bake", bakeWord],
			["cook", cookWord],
		] as const
	).flatMap(([kind, word]) =>
		[...said.matchAll(word)].map(({ index }) => ({
			kind,
			distance: Math.abs(index - place),
		})),
	);
	return maxBy(found, ({ distance }) => -distance)?.kind;
}

/** How long a step takes, if its text says so in English or German, and what that time is for. */
export function stepTime(
	text: string,
): { minutes: number; kind?: StepKind } | undefined {
	const spent = inDigits(text)
		.split(/(?<=[.!?;])\s+(?=\p{Lu})|\n/u)
		.flatMap((sentence) =>
			[...sentence.matchAll(duration)].flatMap((match) => {
				const [whole, isWithin, amount, inHours, bothSides] = match;
				if (isWithin) return [];
				const minutes =
					parseNumber(amount) * (inHours ? 60 : 1) * (bothSides ? 2 : 1);
				const place = match.index + whole.length / 2;
				return [{ minutes, kind: kindAt(sentence, place) }];
			}),
		);
	const total = Math.round(sumBy(spent, ({ minutes }) => minutes));
	if (!total) return undefined;
	return { minutes: total, kind: maxBy(spent, ({ minutes }) => minutes)?.kind };
}
