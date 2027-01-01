import type { Amount } from "#/lib/schemas/common/amount";
import { foodCategorySchema } from "#/lib/schemas/food";
import type { GroceryCategory } from "#/lib/schemas/grocery-category";

const pieces: Amount[] = [1, 2, 3, 4].map((value) => ({
	value,
	unit: "piece",
}));
const weights: Amount[] = [
	{ value: 250, unit: "g" },
	{ value: 500, unit: "g" },
	{ value: 1, unit: "kg" },
];
const volumes: Amount[] = [
	{ value: 500, unit: "ml" },
	{ value: 1, unit: "l" },
];

const drinks: GroceryCategory[] = ["juices_and_soft_drinks", "alcohol"];
const both: GroceryCategory[] = [
	"dairy",
	"oil_and_vinegar",
	"condiments_and_sauces",
];

/** Amounts to tap for something of this category. Nobody buys 500 g of candles. */
export function commonAmounts(category: GroceryCategory) {
	const isFood =
		category !== "other" && foodCategorySchema.safeParse(category).success;
	if (!isFood) return pieces;
	if (drinks.includes(category)) return [...pieces, ...volumes];
	if (both.includes(category)) return [...pieces, ...weights, ...volumes];
	return [...pieces, ...weights];
}
