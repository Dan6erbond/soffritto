import { upperFirst } from "es-toolkit";
import {
	measureChoice,
	NEW_MEASURE,
	pickedMeasure,
} from "#/lib/schemas/common/amount";
import type { Language, Localized } from "#/lib/schemas/common/localized";
import { numberInput } from "#/lib/schemas/common/number";
import type { EntityKind } from "#/lib/schemas/entity";
import type { Measure } from "#/lib/schemas/food";
import type {
	MatchedIngredient,
	PreviewedIngredient,
} from "#/lib/schemas/ingredient";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { PORTION, portionOf } from "./as-food";
import { countInWord } from "./measures";
import type { ReadLine } from "./read-line";

/** An ingredient or a recipe with the name that someone typed. */
export interface MatchedItem
	extends Pick<MatchedIngredient, "name" | "measures"> {
	kind: EntityKind;
	_id: string;
}

/** What "1" means without a unit: a piece, or a portion of a recipe that makes no pieces. */
function unitOfOne(measures: Measure[] | undefined) {
	const portion = portionOf(measures);
	const makesPieces =
		portion?.amount && "unit" in portion.amount
			? portion.amount.unit === "piece"
			: !portion;
	return makesPieces ? "piece" : measureChoice(PORTION);
}

/** The items that a read line can mean: under its name, and under that of its `split`. */
type Matches = Partial<
	Record<"whole" | "split", MatchedItem | null | undefined>
>;

/** A line for the form, from what someone typed and which ingredients there are. */
export function typedLine(
	{ amount, name, note, isOptional, split }: ReadLine,
	{
		id,
		language,
		matches = {},
	}: { id: string; language: Language; matches?: Matches },
): LineInput {
	const isSplit = !!split && !!amount && !matches.whole;
	const item = isSplit ? matches.split : matches.whole;
	const measure = isSplit ? split.measure : amount?.measure;
	const { unit, newMeasure } = measure
		? countInWord(measure, item?.measures)
		: {
				unit:
					amount?.unit ??
					(amount || portionOf(item?.measures)
						? unitOfOne(item?.measures)
						: "g"),
				newMeasure: undefined,
			};

	return {
		id,
		item: {
			kind: item?.kind ?? "ingredient",
			id: item?._id,
			name: item?.name ?? {
				[language]: upperFirst(isSplit ? split.name : name),
			},
			category: "other",
		},
		amount: { value: amount ? String(amount.value) : "", unit },
		newMeasure,
		note: note ? { [language]: note } : undefined,
		isOptional,
	};
}

/** What saving a line creates, besides the line. */
export function newInLine({ item, amount, newMeasure }: LineInput) {
	const isCountedNew =
		amount.value.trim() !== "" && pickedMeasure(amount.unit) === NEW_MEASURE;
	return {
		ingredient: item.id ? undefined : item.name,
		measure: isCountedNew ? newMeasure?.name : undefined,
	};
}

/** What a line in the form says about its food, together with what is stored about it. */
export function foodOfLine(
	{ item, newMeasure }: LineInput,
	known: Partial<PreviewedIngredient> | null | undefined,
) {
	const grams = newMeasure && numberInput.safeParse(newMeasure.grams).data;
	return {
		name: known?.name ?? (item.name as Localized<string>),
		pluralName: known?.pluralName,
		gramsPerMl: known?.gramsPerMl,
		measures: [
			...(known?.measures ?? []),
			...(newMeasure
				? [
						{
							id: NEW_MEASURE,
							name: newMeasure.name as Localized<string>,
							amount: grams
								? ({ value: grams, unit: "g" } as const)
								: undefined,
						},
					]
				: []),
		],
	};
}

/** What "1 onion" means in a step whose recipe already has a line for onions. */
export function typedUseAmount(
	{ amount }: ReadLine,
	line: Pick<LineInput, "amount">,
	measures: Measure[],
): LineInput["amount"] {
	if (!amount) return { value: "", unit: line.amount.unit };
	const counted = amount.measure && countInWord(amount.measure, measures);
	return {
		value: String(amount.value),
		unit:
			amount.unit ??
			// A measure that the food doesn't have can only be added in its line.
			(counted && !counted.newMeasure ? counted.unit : line.amount.unit),
	};
}
