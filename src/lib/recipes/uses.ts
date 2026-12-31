import { groupBy, sum } from "es-toolkit";
import {
	type Amount,
	type MeasureRegion,
	NEW_MEASURE,
} from "#/lib/schemas/common/amount";
import type { FoodFields } from "#/lib/schemas/food";
import type { RecipeLine, RecipeStep, StepUse } from "#/lib/schemas/recipe";
import { convertLike } from "#/lib/units";

type Food = Pick<FoodFields, "gramsPerMl" | "measures">;
type Line = Pick<RecipeLine, "id" | "amount">;
type Use = Pick<StepUse, "id" | "lineId" | "amount">;

/** How the steps share the amount of a line. */
export interface Balance {
	/** Which no step uses. */
	left?: Amount;
	/** Which the steps use, but the line doesn't have. */
	missing?: Amount;
	/** How much the line would need for all steps. */
	needed?: Amount;
}

/** Thirds and cups never add up exactly. */
const TOLERANCE = 0.005;

const isWhole = ({ value }: Amount) =>
	Math.abs(value - Math.round(value)) < TOLERANCE && Math.round(value) > 0;

/** Says "7 cloves" instead of "0.7 bulbs", if the steps count in cloves. */
function inReadableUnit(
	amount: Amount,
	others: Amount[],
	food: Food,
	region: MeasureRegion,
) {
	if (isWhole(amount)) return { ...amount, value: Math.round(amount.value) };
	const readable = others
		.map((other) => convertLike(amount, other, food, region))
		.find((converted) => converted && isWhole(converted));
	return readable ? { ...readable, value: Math.round(readable.value) } : amount;
}

/**
 * What each step takes of a line, and what is left. A step without an amount takes
 * whatever is left, and only the last one of them gets it. Without a balance, some
 * amount can't be compared with the others.
 */
function shareLine(
	total: Amount | undefined,
	uses: Use[],
	food: Food = {},
	region: MeasureRegion,
): { taken: [useId: string, amount: Amount | undefined][]; balance?: Balance } {
	const asked = uses.flatMap(({ amount }) => amount ?? []);
	const taker = uses.filter(({ amount }) => !amount).at(-1);
	const share = (rest?: Amount) =>
		uses.map(({ id, amount }): [string, Amount | undefined] => [
			id,
			amount ?? (id === taker?.id ? rest : undefined),
		]);

	const converted = total
		? asked.map((amount) => convertLike(amount, total, food, region)?.value)
		: [];
	if (!total || converted.includes(undefined)) return { taken: share() };

	const used = sum(converted as number[]);
	const rest = total.value - used;
	const inUnit = (value: number) =>
		inReadableUnit({ ...total, value }, asked, food, region);
	if (rest > total.value * TOLERANCE) {
		const left = inUnit(rest);
		return {
			taken: share(left),
			balance: taker ? {} : { left },
		};
	}
	return {
		taken: share(),
		balance:
			rest < -total.value * TOLERANCE
				? { missing: inUnit(-rest), needed: { ...total, value: used } }
				: {},
	};
}

/** What every step takes, by the id of the use, and the balance of every line, by its id. */
export function shareLines(
	lines: Line[],
	steps: { uses?: Use[] }[],
	foodOf: (lineId: string) => Food | undefined,
	region: MeasureRegion,
) {
	const uses = groupBy(
		steps.flatMap((step) => step.uses ?? []),
		({ lineId }) => lineId,
	);
	const shared = lines.map(({ id, amount }) => ({
		id,
		...shareLine(amount, uses[id] ?? [], foodOf(id), region),
	}));
	return {
		amounts: new Map(shared.flatMap(({ taken }) => taken)),
		balances: new Map(shared.map(({ id, balance }) => [id, balance])),
		usedLines: new Set(Object.keys(uses)),
	};
}

/** In a use, the new measure is the one that its line is counted in. */
export function amountOfUse(
	amount: Amount | undefined,
	line: Line | undefined,
): Amount | undefined {
	if (!amount || !("measureId" in amount)) return amount;
	if (amount.measureId !== NEW_MEASURE) return amount;
	return line?.amount && "measureId" in line.amount
		? { value: amount.value, measureId: line.amount.measureId }
		: undefined;
}

/** Brings the uses in line with the lines, of which some may be gone. */
export function withKnownUses(
	steps: RecipeStep[],
	lines: Line[],
): RecipeStep[] {
	return steps.map(({ uses, ...step }) => {
		const known = uses?.flatMap((use) => {
			const line = lines.find(({ id }) => id === use.lineId);
			return line ? [{ ...use, amount: amountOfUse(use.amount, line) }] : [];
		});
		return known && known.length > 0 ? { ...step, uses: known } : step;
	});
}
