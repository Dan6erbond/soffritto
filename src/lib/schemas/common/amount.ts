import { z } from "zod";
import { numberInput } from "./number";
import { validationKey } from "./validation";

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

export const amountValueSchema = z.number().positive().describe("How many");

/** An amount that makes sense without knowing the food. */
export const commonAmountSchema = z.strictObject({
	value: amountValueSchema,
	unit: unitSchema.describe("A common unit"),
});

/** How much of a food: "2 tbsp", or "3 cloves" with a measure of that food. */
export const amountSchema = z.union([
	commonAmountSchema,
	z.strictObject({
		value: amountValueSchema,
		measureId: measureIdSchema.describe("The id of a measure of this food"),
	}),
]);
export type Amount = z.infer<typeof amountSchema>;

/** Whose spoons and cups are meant, because a cup isn't the same size everywhere. */
export const measureRegionSchema = z.enum(["metric", "us", "uk", "australia"]);
export type MeasureRegion = z.infer<typeof measureRegionSchema>;

const measurePrefix = "measure:";

/** The id of a measure of the food that is only created when the form is saved. */
export const NEW_MEASURE = "new";

/** What `AmountField` holds as the unit: a common unit, or a measure of the food. */
export const measureChoice = (measureId: string) =>
	`${measurePrefix}${measureId}`;

/** The id of the measure that `AmountField` holds as the unit, if it's one. */
export const pickedMeasure = (unit: string) =>
	unit.startsWith(measurePrefix) ? unit.slice(measurePrefix.length) : undefined;

/** For the schema of a form only: what `AmountField` edits. Without a number, there's no amount. */
export const amountInput = z.codec(
	z.object({
		value: numberInput.refine(
			(value) => value === undefined || value > 0,
			validationKey("number_invalid"),
		),
		unit: z.string(),
	}),
	amountSchema.optional(),
	{
		decode: ({ value, unit }) => {
			if (value === undefined) return undefined;
			const measureId = pickedMeasure(unit);
			return measureId === undefined
				? { value, unit: unit as Unit }
				: { value, measureId };
		},
		encode: (amount) => ({
			value: amount?.value,
			unit:
				amount && "measureId" in amount
					? measureChoice(amount.measureId)
					: (amount?.unit ?? "g"),
		}),
	},
);
export type AmountInput = z.input<typeof amountInput>;
