import { convert } from "convert";
import type { Amount, MeasureRegion, Unit } from "./schemas/common/amount";
import type { Localized } from "./schemas/common/localized";
import type { FoodFields, Measure } from "./schemas/food";

const masses = { g: "g", kg: "kg", oz: "oz", lb: "lb" } as const;
const volumes = {
	ml: "ml",
	cl: "cl",
	dl: "dl",
	l: "l",
} as const;

type RegionalUnit = "tsp" | "tbsp" | "cup" | "fl_oz";
/** In ml. */
export const regionalSizes: Record<
	MeasureRegion,
	Record<RegionalUnit, number>
> = {
	metric: { tsp: 5, tbsp: 15, cup: 250, fl_oz: 30 },
	us: {
		tsp: convert(1, "tsp").to("ml"),
		tbsp: convert(1, "tbsp").to("ml"),
		cup: convert(1, "cup").to("ml"),
		fl_oz: convert(1, "fl oz").to("ml"),
	},
	uk: { tsp: 5, tbsp: 15, cup: 250, fl_oz: 28.4130625 },
	australia: { tsp: 5, tbsp: 20, cup: 250, fl_oz: 30 },
};

const isRegional = (unit: Unit): unit is RegionalUnit =>
	unit in regionalSizes.metric;

const isMass = (unit: Unit): unit is keyof typeof masses => unit in masses;
const isVolume = (unit: Unit): unit is keyof typeof volumes | RegionalUnit =>
	unit in volumes || isRegional(unit);

const mlOf = (
	unit: keyof typeof volumes | RegionalUnit,
	region: MeasureRegion,
) =>
	isRegional(unit)
		? regionalSizes[region][unit]
		: convert(1, volumes[unit]).to("ml");

/** The region of a workspace, also of one from before there was a choice. */
export const measureRegionOf = ({
	measureRegion = "metric",
}: {
	measureRegion?: MeasureRegion;
}) => measureRegion;

const regionsOfCountries: Record<string, MeasureRegion> = {
	US: "us",
	GB: "uk",
	AU: "australia",
};

/** A first guess from the language of a browser, such as "en-US". */
export function guessMeasureRegion(language: string): MeasureRegion {
	const country = new Intl.Locale(language).region;
	return (country && regionsOfCountries[country]) || "metric";
}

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
	{ gramsPerMl, measures }: Weights,
	region: MeasureRegion,
) {
	const from = inCommonUnit(amount, measures);
	if (!from) return undefined;
	const { value, unit } = from;

	if (isMass(unit)) {
		if (isMass(to)) return convert(value, masses[unit]).to(masses[to]);
		if (!isVolume(to) || !gramsPerMl) return undefined;
		const grams = convert(value, masses[unit]).to("g");
		return grams / gramsPerMl / mlOf(to, region);
	}
	if (isVolume(unit)) {
		const ml = value * mlOf(unit, region);
		if (isVolume(to)) return ml / mlOf(to, region);
		if (!isMass(to) || !gramsPerMl) return undefined;
		return convert(ml * gramsPerMl, "g").to(masses[to]);
	}
	return undefined;
}

export const toGrams = (amount: Amount, food: Weights, region: MeasureRegion) =>
	convertAmount(amount, "g", food, region);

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
	food: Weights,
	region: MeasureRegion,
): Amount | undefined {
	if (isSameUnit(amount, like)) return amount;
	const { measures } = food;
	const from = measureIdOf(amount);
	const to = measureIdOf(like);
	const one = { ...like, value: 1 };
	const inValue = (value: number | undefined) =>
		value === undefined ? undefined : { ...like, value };

	if (to === undefined && "unit" in like) {
		return inValue(convertAmount(amount, like.unit, food, region));
	}
	const down = to && countIn(amount, to, measures);
	if (down) return inValue(down);
	const up = from && countIn(one, from, measures);
	if (up) return inValue(amount.value / up);
	const common = inCommonUnit(one, measures);
	if (!common) return undefined;
	const converted = convertAmount(amount, common.unit, food, region);
	return inValue(converted && converted / common.value);
}
