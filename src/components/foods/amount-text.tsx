import { useLocalized } from "#/hooks/use-localized";
import { formatFraction } from "#/lib/amounts";
import { formatNumber } from "#/lib/format-number";
import { severalOf } from "#/lib/recipes/measure-words";
import type { Amount, Unit } from "#/lib/schemas/common/amount";
import type { Measure } from "#/lib/schemas/food";
import { unitLabels } from "#/lib/unit-labels";

/** Nobody writes ½ kg on a scale. */
const inDecimals: Unit[] = ["g", "kg", "ml", "cl", "dl", "l"];

/** An amount as it was entered, such as "1½ cups" or "3 Cloves". */
export function AmountText({
	amount,
	measures = [],
	withoutPiece = false,
}: {
	amount: Amount;
	/** The food's own measures. */
	measures?: Pick<Measure, "id" | "name">[];
	/** For "2", where the food after it says what is counted. */
	withoutPiece?: boolean;
}) {
	const localize = useLocalized();
	const { value } = amount;
	const decimals = formatNumber(value, { maximumFractionDigits: 2 });

	if ("measureId" in amount) {
		const measure = measures.find(({ id }) => id === amount.measureId);
		const name = localize(measure?.name);
		return (
			<>
				{formatFraction(value) ?? decimals}{" "}
				{name && (
					<span lang={name.language}>
						{value > 1 ? severalOf(name.value, name.language) : name.value}
					</span>
				)}
			</>
		);
	}
	const { unit } = amount;
	const number = inDecimals.includes(unit) ? undefined : formatFraction(value);
	if (unit === "piece" && withoutPiece) return number ?? decimals;
	return `${number ?? decimals} ${unitLabels[unit]({ count: value })}`;
}
