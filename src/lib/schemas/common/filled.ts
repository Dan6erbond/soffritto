import { isString, omitBy } from "es-toolkit";
import { z } from "zod";
import { validationKey } from "./validation";

const isBlank = (value: unknown) =>
	value === undefined ||
	(isString(value) && !value.trim()) ||
	(Array.isArray(value) && value.length === 0);

const withoutBlanks = (values: object) => omitBy({ ...values }, isBlank);

/** An object whose fields are all optional, but that has at least one of them. */
export function atLeastOne<Schema extends z.ZodObject>(schema: Schema) {
	return schema.refine(
		(values) => Object.keys(withoutBlanks(values)).length > 0,
		validationKey("required"),
	);
}

/**
 * For the schema of a form only: `typed` is the group of fields as the form holds it,
 * `stored` the schema of the record. Fields left empty are dropped. With none left, the
 * whole group counts as missing. Fill the form with `z.encode`.
 */
export function filledInput<
	Typed extends z.ZodObject,
	Stored extends z.ZodType,
>(typed: Typed, stored: Stored) {
	return z.codec(typed.optional(), stored, {
		decode: (values = {} as z.output<Typed>) => {
			const filled = withoutBlanks(values);
			const isEmpty = Object.keys(filled).length === 0;
			return (isEmpty ? undefined : filled) as z.input<Stored>;
		},
		encode: (values) => values as z.output<Typed> | undefined,
	});
}
