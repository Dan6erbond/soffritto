import { convert } from "convert";
import type { Amount, Unit } from "./schemas/common/amount";
import type { Localized } from "./schemas/common/localized";
import type { FoodFields, Measure } from "./schemas/food";

const masses = { g: "g", kg: "kg", oz: "oz", lb: "lb" } as const;
const volumes = {
	ml: "ml",
	cl: "cl",
	dl: "dl",
	l: "l",
	tsp: "tsp",
	tbsp: "tbsp",
	cup: "cup",
	fl_oz: "fl oz",
} as const;

const isMass = (unit: Unit): unit is keyof typeof masses => unit in masses;
const isVolume = (unit: Unit): unit is keyof typeof volumes => unit in volumes;

/** The measure that says what the unit `piece` weighs. */
export const PIECE = "piece";
export const pieceName = {
	en: "Piece",
	de: "Stück",
} satisfies Localized<string>;

/** What has to be known about a food to weigh it. */
type Weights = Pick<FoodFields, "gramsPerMl" | "measures">;
type Measures = Pick<Measure, "id" | "amount">[];

/** The measure that an amount is counted in, if it isn't in a common unit. */
export function measureIdOf(amount: Amount) {
	if ("measureId" in amount) return amount.measureId;
	return amount.unit === PIECE ? PIECE : undefined;
}

/** Follows measures such as 1 bulb = 10 cloves down to a mass or a volume. */
function inCommonUnit(
	amount: Amount,
	measures: Measures = [],
	seen: string[] = [],
): { value: number; unit: Unit } | undefined {
	const measureId = measureIdOf(amount);
	if (measureId === undefined) return amount as { value: number; unit: Unit };
	const one = measures.find(({ id }) => id === measureId)?.amount;
	if (!one || seen.includes(measureId)) return undefined;
	const found = inCommonUnit(one, measures, [...seen, measureId]);
	return found && { ...found, value: found.value * amount.value };
}

/**
 * How much an amount is in another mass or volume. Undefined if that isn't known, which
 * is normal, as for a pinch or a clove without a weight. It never guesses.
 */
export function convertAmount(
	amount: Amount,
	to: Unit,
	{ gramsPerMl, measures }: Weights = {},
) {
	const from = inCommonUnit(amount, measures);
	if (!from) return undefined;
	const { value, unit } = from;

	if (isMass(unit)) {
		if (isMass(to)) return convert(value, masses[unit]).to(masses[to]);
		if (!isVolume(to) || !gramsPerMl) return undefined;
		const grams = convert(value, masses[unit]).to("g");
		return convert(grams / gramsPerMl, "ml").to(volumes[to]);
	}
	if (isVolume(unit)) {
		if (isVolume(to)) return convert(value, volumes[unit]).to(volumes[to]);
		if (!isMass(to) || !gramsPerMl) return undefined;
		const ml = convert(value, volumes[unit]).to("ml");
		return convert(ml * gramsPerMl, "g").to(masses[to]);
	}
	return undefined;
}

export const toGrams = (amount: Amount, food?: Weights) =>
	convertAmount(amount, "g", food);

/** Whether a measure is defined through itself, also through others. */
export function isCircular(measure: Measures[number], measures: Measures) {
	const seen = new Set<string>();
	let next: Measures[number] | undefined = measure;
	while (next?.amount) {
		if (seen.has(next.id)) return true;
		seen.add(next.id);
		const id = measureIdOf(next.amount);
		next = measures.find((other) => other.id === id);
	}
	return false;
}

/** Follows measures such as 1 bulb = 10 cloves down to another measure. */
function countIn(
	amount: Amount,
	target: string,
	measures: Measures = [],
	seen: string[] = [],
): number | undefined {
	const measureId = measureIdOf(amount);
	if (measureId === target) return amount.value;
	const one = measures.find(({ id }) => id === measureId)?.amount;
	if (!one || !measureId || seen.includes(measureId)) return undefined;
	const count = countIn(one, target, measures, [...seen, measureId]);
	return count && count * amount.value;
}

export const isSameUnit = (a: Amount, b: Amount) =>
	"unit" in a && "unit" in b
		? a.unit === b.unit
		: measureIdOf(a) === measureIdOf(b);

/**
 * An amount in what another one is counted in, such as 1 bulb in cloves. Works between
 * measures that know each other, even if nothing about their weight is known.
 */
export function convertLike(
	amount: Amount,
	like: Amount,
	food: Weights = {},
): Amount | undefined {
	if (isSameUnit(amount, like)) return amount;
	const { measures } = food;
	const from = measureIdOf(amount);
	const to = measureIdOf(like);
	const one = { ...like, value: 1 };
	const inValue = (value: number | undefined) =>
		value === undefined ? undefined : { ...like, value };

	if (to === undefined && "unit" in like) {
		return inValue(convertAmount(amount, like.unit, food));
	}
	const down = to && countIn(amount, to, measures);
	if (down) return inValue(down);
	const up = from && countIn(one, from, measures);
	if (up) return inValue(amount.value / up);
	const common = inCommonUnit(one, measures);
	if (!common) return undefined;
	const converted = convertAmount(amount, common.unit, food);
	return inValue(converted && converted / common.value);
}
