import { useLocalized } from "#/hooks/use-localized";
import { formatFraction } from "#/lib/amounts";
import { formatNumber } from "#/lib/format-number";
import type { Amount, Unit } from "#/lib/schemas/common/amount";
import type { Measure } from "#/lib/schemas/food";
import { unitLabels } from "#/lib/unit-labels";

/** Nobody writes ½ kg on a scale. */
const inDecimals: Unit[] = ["g", "kg", "ml", "cl", "dl", "l"];

/** An amount as it was entered, such as "1½ cups" or "3 Clove". */
export function AmountText({
	amount,
	measures = [],
}: {
	amount: Amount;
	/** The food's own measures. */
	measures?: Measure[];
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
				<span lang={name?.language}>{name?.value}</span>
			</>
		);
	}
	const { unit } = amount;
	const number = inDecimals.includes(unit) ? undefined : formatFraction(value);
	return `${number ?? decimals} ${unitLabels[unit]({ count: value })}`;
}
