import { ceil, groupBy, round, sortBy } from "es-toolkit/compat";
import type { Amount, MeasureRegion } from "#/lib/schemas/common/amount";
import type { FoodFields } from "#/lib/schemas/food";
import type { GroceryNeed, GroceryPart } from "#/lib/schemas/grocery";
import { convertLike, measureIdOf, toGrams } from "#/lib/units";

type Bought = Pick<FoodFields, "gramsPerMl" | "measures"> & {
	isWholeOnly?: boolean;
};
type Part = Pick<
	GroceryPart,
	"_id" | "gramsPerMl" | "measures" | "gramsPerWhole"
>;

const isCounted = (amount: Amount) => measureIdOf(amount) !== undefined;

/** Up, so that nothing is missing. The first `round` drops what calculating leaves over. */
function roundUp(amount: Amount): Amount {
	const value = round(amount.value, 6);
	if (isCounted(amount)) return { ...amount, value: ceil(value) };
	switch ("unit" in amount ? amount.unit : undefined) {
		case "g":
		case "ml":
			return { ...amount, value: ceil(value) };
		case "kg":
		case "l":
			return { ...amount, value: ceil(value, 2) };
	}
	return { ...amount, value: ceil(value * 4) / 4 };
}

/**
 * How many wholes the parts take. Juice and zest come from the same lemon, so the part
 * that takes most decides. A part whose yield nobody knows takes none: it never guesses.
 */
function wholesFor(needs: GroceryNeed[], parts: Part[], region: MeasureRegion) {
	const byPart = groupBy(
		needs.filter(({ partId }) => partId),
		({ partId }) => partId,
	);
	const wholes = parts.map((part) => {
		if (!part.gramsPerWhole) return 0;
		let grams = 0;
		for (const { amount } of byPart[part._id] ?? []) {
			grams += (amount && toGrams(amount, part, region)) ?? 0;
		}
		return grams / part.gramsPerWhole;
	});
	return Math.max(0, ...wholes);
}

/**
 * What to buy for all needs of a card together. Amounts that can't be converted into each
 * other stay side by side. Only the totals are rounded, and always up.
 */
export function totalOf(
	needs: GroceryNeed[],
	food: Bought,
	parts: Part[],
	region: MeasureRegion,
): Amount[] {
	const wholes = wholesFor(needs, parts, region);
	const amounts = needs.flatMap(({ amount, partId }) =>
		amount && !partId ? amount : [],
	);
	if (wholes > 0) amounts.push({ value: wholes, unit: "piece" });

	const totals: Amount[] = [];
	// What is counted goes first, because that's how it's bought.
	for (const amount of sortBy(amounts, (amount) => !isCounted(amount))) {
		const isAdded = totals.some((total, index) => {
			const converted = convertLike(amount, total, food, region);
			if (!converted) return false;
			totals[index] = { ...total, value: total.value + converted.value };
			return true;
		});
		if (!isAdded) totals.push(amount);
	}
	return totals.map((total) => {
		const pieces =
			food.isWholeOnly && !isCounted(total)
				? convertLike(total, { value: 1, unit: "piece" }, food, region)
				: undefined;
		return roundUp(pieces ?? total);
	});
}
