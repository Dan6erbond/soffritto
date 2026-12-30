import type { z } from "zod";

/**
 * The `onSubmit` of a form. TanStack Form hands over what was typed, so this
 * parses it once, and `save` gets the trimmed and converted values.
 */
export function parsedSubmit<Schema extends z.ZodType>(
	schema: Schema,
	save: (values: z.output<Schema>) => unknown,
) {
	return async ({ value }: { value: z.input<Schema> }) => {
		await save(schema.parse(value));
	};
}
