import { upperFirst } from "es-toolkit";
import { NEW_MEASURE, pickedMeasure } from "#/lib/schemas/common/amount";
import type { Language } from "#/lib/schemas/common/localized";
import type { MatchedIngredient } from "#/lib/schemas/ingredient";
import type { LineInput } from "#/lib/schemas/recipe-form";
import { countInWord } from "./measures";
import type { ReadLine } from "./read-line";

/** The ingredients that a read line can mean: under its name, and under that of its `split`. */
type Matches = Partial<
	Record<"whole" | "split", MatchedIngredient | null | undefined>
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
	const ingredient = isSplit ? matches.split : matches.whole;
	const measure = isSplit ? split.measure : amount?.measure;
	const { unit, newMeasure } = measure
		? countInWord(measure, ingredient?.measures)
		: {
				unit: amount ? (amount.unit ?? "piece") : "g",
				newMeasure: undefined,
			};

	return {
		id,
		ingredient: {
			id: ingredient?._id,
			name: ingredient?.name ?? {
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
export function newInLine({ ingredient, amount, newMeasure }: LineInput) {
	const isCountedNew =
		amount.value.trim() !== "" && pickedMeasure(amount.unit) === NEW_MEASURE;
	return {
		ingredient: ingredient.id ? undefined : ingredient.name,
		measure: isCountedNew ? newMeasure?.name : undefined,
	};
}
