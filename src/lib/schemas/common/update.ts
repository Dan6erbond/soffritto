import { mapValues } from "es-toolkit";
import { z } from "zod";

type Clearable<Field extends z.ZodType> = z.ZodPipe<
	z.ZodNullable<Field>,
	z.ZodTransform<z.output<Field> | undefined, z.output<Field> | null>
>;

type UpdateField<Field> =
	Field extends z.ZodDefault<infer Inner extends z.ZodType>
		? z.ZodOptional<Inner>
		: Field extends z.ZodOptional<infer Inner extends z.ZodType>
			? z.ZodOptional<Clearable<Inner>>
			: Field extends z.ZodType
				? z.ZodOptional<Field>
				: never;

type UpdateShape<Shape extends z.ZodRawShape> = {
	[Key in keyof Shape]: UpdateField<Shape[Key]>;
};

function updateField(field: z.ZodType): z.ZodType {
	if (field instanceof z.ZodDefault) {
		return (field.unwrap() as z.ZodType).optional();
	}
	if (field instanceof z.ZodOptional) {
		const clearable = (field.unwrap() as z.ZodType)
			.nullable()
			.transform((value) => value ?? undefined)
			.optional();
		const { description } = field;
		return description ? clearable.describe(description) : clearable;
	}
	return field.optional();
}

/**
 * The schema for changing a record. A missing field stays as it is, and `null`
 * clears a field that may be empty. The result goes straight into `ctx.db.patch`.
 *
 * Use this instead of `.partial()`, which keeps the defaults, so that changing
 * one field would reset the others.
 */
export function updateSchemaOf<Shape extends z.ZodRawShape>(
	schema: z.ZodObject<Shape>,
) {
	const shape = schema.shape as unknown as Record<string, z.ZodType>;
	return z.object(mapValues(shape, updateField)) as unknown as z.ZodObject<
		UpdateShape<Shape>
	>;
}
