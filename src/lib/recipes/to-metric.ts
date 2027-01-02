import { convert } from "convert";
import type { Amount, MeasureRegion, Unit } from "#/lib/schemas/common/amount";
import type { FoodFields } from "#/lib/schemas/food";
import { convertAmount, regionalSizes } from "#/lib/units";

type Regions = { from: MeasureRegion; to: MeasureRegion };

/** What people in another region don't have in their kitchen. Spoons are close enough. */
const isForeign = (unit: Unit, { from, to }: Regions) =>
	to !== "us" &&
	(unit === "oz" ||
		unit === "lb" ||
		((unit === "cup" || unit === "fl_oz") &&
			regionalSizes[from][unit] !== regionalSizes[to][unit]));

/** As people would measure it. */
const rounded = (value: number) =>
	value >= 50 ? Math.round(value / 5) * 5 : Math.max(1, Math.round(value));

/** Whether something is as heavy as water, such as milk, so that people pour it. */
const isPoured = ({ gramsPerMl }: Pick<FoodFields, "gramsPerMl">) =>
	!!gramsPerMl && gramsPerMl > 0.97 && gramsPerMl < 1.06;

/**
 * An amount from a recipe of another region in grams, or in ml if nobody knows the weight.
 * Undefined if it can stay as it is.
 */
export function toMetric(
	amount: Amount,
	food: Pick<FoodFields, "gramsPerMl" | "measures">,
	regions: Regions,
): { value: number; unit: "g" | "ml" } | undefined {
	if (!("unit" in amount) || !isForeign(amount.unit, regions)) return undefined;
	const convertTo = (unit: "g" | "ml") => {
		const value = convertAmount(amount, unit, food, regions.from);
		return value === undefined ? undefined : { value: rounded(value), unit };
	};
	const isWeight = amount.unit === "oz" || amount.unit === "lb";
	return isWeight || !isPoured(food)
		? (convertTo("g") ?? convertTo("ml"))
		: convertTo("ml");
}

const printedAmount = /(\d+(?:[.,]\d+)?)\s*(g|grams?|kg|ml)(?![\p{L}\d])/iu;
const onlyPrinted = new RegExp(
	`^(?:(?:about|approx\\.?|ca\\.?)\\s+)?${printedAmount.source}$`,
	"iu",
);

/**
 * What the page itself says in grams or ml, as in "2 cups (250g) flour", which is better
 * than what we work out, and the note without it.
 */
export function printedMetric(note: string) {
	const [, value, unit] = printedAmount.exec(note) ?? [];
	if (!value) return undefined;
	const rest = note
		.split(/[;,]\s+/)
		.filter((part) => !onlyPrinted.test(part.trim()));
	return {
		amount: {
			value: Number(value.replace(",", ".")),
			unit: /^(?:kg|ml)$/i.test(unit)
				? (unit.toLowerCase() as "kg" | "ml")
				: ("g" as const),
		},
		note: rest.join(", ") || undefined,
	};
}

const fahrenheit =
	/(\d{2,3})(?:(\s*(?:-|–|to|bis)\s*)(\d{2,3}))?\s*(?:°|º|degrees?|grad)?\s*F(?:ahrenheit)?(?![\p{L}\d])/giu;
const celsius = /\d\s*(?:°|º|degrees?|grad)?\s*C(?:elsius)?(?![\p{L}\d])/iu;

/** Ovens go in steps of ten. For the inside of meat, each degree counts. */
function inCelsius(degrees: string) {
	const value = convert(Number(degrees), "F").to("C");
	return value >= 90 ? Math.round(value / 10) * 10 : Math.round(value);
}

/** The temperatures of a text in °C, unless it says them in both. */
export function withCelsius(text: string, { to }: Pick<Regions, "to">) {
	const changes: { before: string; after: string }[] = [];
	if (to === "us" || celsius.test(text)) return { text, changes };
	const converted = text.replace(
		fahrenheit,
		(before, from: string, between?: string, until?: string) => {
			const degrees = until
				? `${inCelsius(from)}${between}${inCelsius(until)}`
				: inCelsius(from);
			const after = `${degrees} °C`;
			changes.push({ before, after });
			return after;
		},
	);
	return { text: converted, changes };
}
