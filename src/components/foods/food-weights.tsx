import { Section } from "#/components/section";
import { useLocalized } from "#/hooks/use-localized";
import { formatNumber } from "#/lib/format-number";
import type { FoodFields } from "#/lib/schemas/food";
import { m } from "#/paraglide/messages";
import { AmountText } from "./amount-text";

/** What 100 ml and each measure of a food weigh. Nothing if none of it is known. */
export function FoodWeights({
	food: { gramsPerMl, measures = [] },
}: {
	food: Pick<FoodFields, "gramsPerMl" | "measures">;
}) {
	const localize = useLocalized();
	if (!gramsPerMl && measures.length === 0) return null;

	return (
		<Section title={m.food_weights()}>
			<ul className="flex flex-col gap-1 text-sm">
				{gramsPerMl && (
					<li>
						{m.food_weight_of_100_ml({
							grams: formatNumber(gramsPerMl * 100, {
								maximumFractionDigits: 1,
							}),
						})}
					</li>
				)}
				{measures.map(({ id, name: names, amount }) => {
					const name = localize(names);
					return (
						<li key={id}>
							1 <span lang={name?.language}>{name?.value}</span>
							{amount && (
								<>
									{" = "}
									<AmountText amount={amount} measures={measures} />
								</>
							)}
						</li>
					);
				})}
			</ul>
		</Section>
	);
}
