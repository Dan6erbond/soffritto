import type { z } from "zod";

/** The options of a `Select`, in the order of the schema. Call it while rendering. */
export function choiceItems<Key extends string>(
	schema: z.ZodEnum<{ [K in Key]: K }>,
	labels: Record<Key, () => string>,
) {
	return schema.options.map((value) => ({ value, label: labels[value]() }));
}
