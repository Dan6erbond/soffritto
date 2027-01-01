import { AmountText } from "#/components/foods/amount-text";
import type { Amount } from "#/lib/schemas/common/amount";
import type { PickedGrocery } from "#/lib/schemas/grocery";

/** Amounts that can't be added up, side by side: "2 + 200 g". */
export function AmountsText({
	amounts,
	measures,
}: { amounts: Amount[] } & Pick<PickedGrocery, "measures">) {
	return amounts.map((amount, index) => (
		<span key={"unit" in amount ? amount.unit : amount.measureId}>
			{index > 0 && " + "}
			<AmountText amount={amount} measures={measures} withoutPiece />
		</span>
	));
}
