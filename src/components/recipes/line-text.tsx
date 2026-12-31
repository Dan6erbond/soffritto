import type { ReactNode } from "react";
import { AmountText } from "#/components/foods/amount-text";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { formatNumber } from "#/lib/format-number";
import { piecesIn } from "#/lib/recipes/scale";
import type { Language, Localized } from "#/lib/schemas/common/localized";
import type { Measure } from "#/lib/schemas/food";
import type { RecipeLine } from "#/lib/schemas/recipe";
import { m } from "#/paraglide/messages";

type LineTextProps = Partial<
	Pick<RecipeLine, "amount" | "note" | "isOptional">
> & {
	food: {
		name: Localized<string>;
		pluralName?: Localized<string>;
		measures?: Measure[];
		gramsPerMl?: number;
		isWholeOnly?: boolean;
	};
	/** Shows the name of the food, such as in a badge. */
	children?: (name: { value: string; language: Language }) => ReactNode;
};

/** A line as people read it, such as "2 onions, sliced". */
export function LineText({
	amount,
	note: notes,
	isOptional,
	food,
	children,
}: LineTextProps) {
	const { measureRegion } = useWorkspace();
	const { name, pluralName, measures } = food;
	const pieces = amount && piecesIn(amount, food, measureRegion);
	const localize = useLocalized();
	const isSeveral =
		amount && "unit" in amount && amount.unit === "piece" && amount.value > 1;
	const one = localize(name);
	const several = localize(pluralName);
	// A plural in another language than the name would surprise more than help.
	const shown =
		isSeveral && several?.language === one?.language ? several : one;
	const note = localize(notes);

	return (
		<>
			{amount && (
				<>
					<span className="font-medium">
						<AmountText amount={amount} measures={measures} withoutPiece />
					</span>{" "}
					{pieces !== undefined && (
						<>({m.recipe_line_pieces({ count: formatNumber(pieces) })}) </>
					)}
				</>
			)}
			{shown &&
				(children?.(shown) ?? <span lang={shown.language}>{shown.value}</span>)}
			{note && (
				<span className="text-muted-foreground" lang={note.language}>
					, {note.value}
				</span>
			)}
			{isOptional && (
				<span className="text-muted-foreground">
					{" "}
					({m.recipe_line_optional()})
				</span>
			)}
		</>
	);
}
