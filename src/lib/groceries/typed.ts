import { formatNumber } from "#/lib/format-number";
import { measureNameOf, severalOf } from "#/lib/recipes/measure-words";
import { countInWord } from "#/lib/recipes/measures";
import { type ReadLine, readLine } from "#/lib/recipes/read-line";
import type { Amount, Unit } from "#/lib/schemas/common/amount";
import { pickedMeasure } from "#/lib/schemas/common/amount";
import type { Language } from "#/lib/schemas/common/localized";
import type { Measure } from "#/lib/schemas/food";
import type { PickedGrocery } from "#/lib/schemas/grocery";

/** What a text such as "500 g" or "UHT" says about something to buy. */
export interface Specification {
	amount?: Amount;
	details: string[];
}

/** "2 cans" is a detail of something that isn't known to come in cans. */
function specify(
	{ amount, note }: Pick<ReadLine, "amount" | "note">,
	measures: Measure[],
	language: Language,
): Specification {
	const details = note?.split(", ") ?? [];
	if (!amount) return { details };
	const { value, unit = "piece", measure } = amount;
	if (!measure) return { amount: { value, unit: unit as Unit }, details };
	const counted = countInWord(measure, measures);
	const measureId = pickedMeasure(counted.unit);
	if (!counted.newMeasure && measureId) {
		return { amount: { value, measureId }, details };
	}
	const name = measureNameOf(measure)[language] ?? measure;
	const word = value > 1 ? severalOf(name, language) : name;
	return { details: [`${formatNumber(value)} ${word}`, ...details] };
}

/** Reads "500 g leek" or "milk, UHT" as the name of a thing and what it should be like. */
export function readGrocery(typed: string, language: Language) {
	const line = readLine(typed);
	return {
		name: line.name,
		specifyFor: ({ measures = [] }: Partial<Pick<PickedGrocery, "measures">>) =>
			specify(line, measures, language),
	};
}
export type ReadGrocery = ReturnType<typeof readGrocery>;

/** Reads what someone types as a tag: an amount, or a detail such as "UHT". */
export function readTag(
	typed: string,
	measures: Measure[],
	language: Language,
): Specification {
	// The reader only takes an amount if a food follows it.
	const { amount, name, note } = readLine(`${typed} x`);
	return amount && name === "x" && !note
		? specify({ amount }, measures, language)
		: { details: [typed.trim()] };
}
