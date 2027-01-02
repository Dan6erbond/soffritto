import { groupBy, maxBy, minBy, round, sum } from "es-toolkit";
import type { Amount, MeasureRegion } from "#/lib/schemas/common/amount";
import type { Scaling } from "#/lib/schemas/common/scaling";
import type { FoodCategory, FoodFields } from "#/lib/schemas/food";
import type { RecipeLine, RecipeStep, StepUse } from "#/lib/schemas/recipe";
import { convertLike, isSameUnit } from "#/lib/units";

interface ScaledFood extends Pick<FoodFields, "gramsPerMl" | "measures"> {
	scaling?: Scaling;
	isWholeOnly?: boolean;
	category?: FoodCategory;
}

/** Twice as much soup needs less than twice as much salt. There is no agreed formula. */
const exponents: Record<Scaling, number> = {
	normal: 1,
	gentle: 0.8,
	very_gentle: 0.5,
};

export const scalingOf = ({
	scaling,
	category,
}: Pick<ScaledFood, "scaling" | "category">): Scaling =>
	scaling ?? (category === "herbs_and_spices" ? "gentle" : "normal");

const isCounted = (amount: Amount) =>
	"measureId" in amount || amount.unit === "piece";

/** The steps that people can measure in: 5 g, but a quarter or a third of a cup. */
function gridsOf(amount: Amount, isWholeOnly: boolean): number[] {
	const { value } = amount;
	if (isWholeOnly && isCounted(amount)) return [1];
	switch ("unit" in amount ? amount.unit : undefined) {
		case "g":
		case "ml":
			return [value < 10 ? 0.5 : value < 500 ? 1 : 5];
		case "kg":
		case "l":
			return [0.01];
		case "cl":
		case "dl":
			return [value < 10 ? 0.25 : 1];
	}
	if (value >= 10) return [1];
	return value < 3 / 16 ? [1 / 8] : [1 / 4, 1 / 3];
}

/** The closest amount that people can measure, never nothing, and the grid that it's on. */
function inPractice<Kind extends Amount>(amount: Kind, isWholeOnly = false) {
	const options = gridsOf(amount, isWholeOnly).map((grid) => ({
		grid,
		value: Math.max(1, Math.round(round(amount.value / grid, 6))) * grid,
	}));
	const { grid, value } =
		minBy(options, (option) => Math.abs(option.value - amount.value)) ??
		options[0];
	return { grid, amount: { ...amount, value: round(value, 6) } };
}

/**
 * Splits a number of things by their shares, so that everyone gets at least one and all
 * are given out. Undefined if there are too few.
 */
function handOut(count: number, shares: number[]) {
	if (count < shares.length) return undefined;
	const exact = shares.map((share) => share * count);
	const given = exact.map((value) => Math.max(1, Math.floor(value)));
	while (sum(given) !== count) {
		const step = sum(given) < count ? 1 : -1;
		const index = maxBy(
			[...given.keys()].filter((index) => step > 0 || given[index] > 1),
			(index) => (exact[index] - given[index]) * step,
		);
		if (index === undefined) return undefined;
		given[index] += step;
	}
	return given;
}

/** What the steps take of a line after it was scaled from one total to another. */
function scaleUses(
	uses: StepUse[],
	before: Amount | undefined,
	after: { grid: number; amount: Amount } | undefined,
	ratio: number,
	food: ScaledFood,
): [useId: string, amount: Amount][] {
	const asked = uses.flatMap(({ id, amount }) =>
		amount ? [{ id, amount }] : [],
	);
	const used = sum(asked.map(({ amount }) => amount.value));
	const isShared =
		before &&
		after &&
		asked.every(({ amount }) => isSameUnit(amount, before)) &&
		used <= before.value * 1.005;
	if (!isShared) {
		return asked.map(({ id, amount }) => [
			id,
			inPractice({ ...amount, value: amount.value * ratio }, food.isWholeOnly)
				.amount,
		]);
	}
	const shares = asked.map(({ amount }) => amount.value / before.value);
	const rest = 1 - sum(shares);
	const { grid, amount: total } = after;
	const given = handOut(
		Math.round(total.value / grid),
		rest > 0.005 ? [...shares, rest] : shares,
	);
	return asked.map(({ id, amount }, index) => [
		id,
		{
			...amount,
			value: round(
				given ? given[index] * grid : shares[index] * total.value,
				6,
			),
		},
	]);
}

/**
 * The lines and steps of a recipe for another number of portions, in amounts that people
 * can measure. What the steps take still adds up to the total of their line.
 */
export function scaleRecipe<
	Line extends Pick<RecipeLine, "id" | "amount" | "scaling">,
>(
	{ lines, steps }: { lines: Line[]; steps: RecipeStep[] },
	factor: number,
	foodOf: (line: Line) => ScaledFood | undefined,
) {
	if (factor === 1) return { lines, steps };
	const uses = groupBy(
		steps.flatMap((step) => step.uses ?? []),
		({ lineId }) => lineId,
	);
	const scaled = lines.map((line) => {
		const food = foodOf(line) ?? {};
		const scaling = line.scaling ?? scalingOf(food);
		const ratio = factor ** exponents[scaling];
		const { amount } = line;
		const total =
			amount &&
			inPractice({ ...amount, value: amount.value * ratio }, food.isWholeOnly);
		return {
			line: { ...line, amount: total?.amount },
			taken: scaleUses(uses[line.id] ?? [], amount, total, ratio, food),
		};
	});
	const taken = new Map(scaled.flatMap(({ taken }) => taken));
	return {
		lines: scaled.map(({ line }) => line),
		steps: steps.map((step) => ({
			...step,
			uses: step.uses?.map((use) => ({ ...use, amount: taken.get(use.id) })),
		})),
	};
}

export const scaleAmount = <Kind extends Amount>(
	amount: Kind,
	factor: number,
) =>
	factor === 1
		? amount
		: inPractice({ ...amount, value: amount.value * factor }).amount;

/** How many pieces a weight is, for what people only use whole. */
export function piecesIn(
	amount: Amount,
	food: ScaledFood,
	region: MeasureRegion,
) {
	if (!food.isWholeOnly || isCounted(amount)) return undefined;
	const pieces = convertLike(amount, { value: 1, unit: "piece" }, food, region);
	return pieces && Math.max(1, Math.round(pieces.value));
}
