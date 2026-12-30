import { z } from "zod";

export const unitSchema = z.enum([
	"g",
	"kg",
	"ml",
	"cl",
	"dl",
	"l",
	"tsp",
	"tbsp",
	"cup",
	"oz",
	"lb",
	"fl_oz",
	"pinch",
	"piece",
]);
export type Unit = z.infer<typeof unitSchema>;

/** The id of one of a food's own measures, such as its clove. */
export const measureIdSchema = z.string().min(1);

const value = z.number().positive();

/** How much of a food: "2 tbsp", or "3 cloves" with a measure of that food. */
export const amountSchema = z.union([
	z.strictObject({ value, unit: unitSchema }),
	z.strictObject({ value, measureId: measureIdSchema }),
]);
export type Amount = z.infer<typeof amountSchema>;
