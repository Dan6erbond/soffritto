import { isCalled } from "#/lib/food";
import {
	type AmountInput,
	measureChoice,
	NEW_MEASURE,
	pickedMeasure,
} from "#/lib/schemas/common/amount";
import type { Localized } from "#/lib/schemas/common/localized";
import type { Measure } from "#/lib/schemas/food";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { PORTION, portionOf } from "./as-food";
import { type MeasureWordId, measureNameOf } from "./measure-words";

type CountedIn = Pick<LineInput, "newMeasure"> & { unit: AmountInput["unit"] };

/**
 * Counts in the food's own measure if it has one with this name, or else in a new one. A
 * recipe gets no new ones, so it's counted in portions.
 */
export function countIn(
	name: Localized<string>,
	measures: Measure[] = [],
): CountedIn {
	const known = measures.find((measure) =>
		Object.values(name).some((wanted) => isCalled(measure.name, wanted)),
	);
	const counted = known ?? portionOf(measures);
	return counted
		? { unit: measureChoice(counted.id), newMeasure: undefined }
		: {
				unit: measureChoice(NEW_MEASURE),
				newMeasure: { name, grams: "" },
			};
}

export const countInWord = (word: MeasureWordId, measures?: Measure[]) =>
	countIn(measureNameOf(word), measures);

/** What "1" means without a unit: a piece, or a portion of a recipe that makes no pieces. */
export function unitOfOne(measures: Measure[] | undefined) {
	const portion = portionOf(measures);
	const makesPieces =
		portion?.amount && "unit" in portion.amount
			? portion.amount.unit === "piece"
			: !portion;
	return makesPieces ? "piece" : measureChoice(PORTION);
}

/** What a line is counted in after it got another ingredient, which has its own measures. */
export function carryMeasureOver(
	{
		amount,
		newMeasure,
	}: Pick<LineInput, "amount"> & Partial<Pick<LineInput, "newMeasure">>,
	before: Measure[] = [],
	after: Measure[] = [],
): CountedIn {
	const id = pickedMeasure(amount.unit);
	if (id === undefined) {
		const isRecipe = !!portionOf(after);
		const isCount = amount.unit === "piece" || !amount.value.trim();
		const unit = isRecipe && isCount ? unitOfOne(after) : amount.unit;
		return { unit, newMeasure };
	}
	const name =
		id === NEW_MEASURE
			? newMeasure?.name
			: before.find((measure) => measure.id === id)?.name;
	if (!name) return { unit: amount.unit, newMeasure };
	const counted = countIn(name, after);
	return counted.newMeasure && newMeasure
		? { ...counted, newMeasure }
		: counted;
}
