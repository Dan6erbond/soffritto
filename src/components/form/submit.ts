import type { AnyFormApi } from "@tanstack/react-form";
import { mapValues, pick, pickBy, uniq } from "es-toolkit";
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

/** What `updateSchemaOf` takes: only a field that may be empty can be `null`. */
type Changes<Values> = {
	[Key in keyof Values]?:
		| Exclude<Values[Key], undefined>
		| (undefined extends Values[Key] ? null : never);
};

/** Names of the fields that someone edited. `lines[0].name` counts as `lines`. */
function editedFields(form: AnyFormApi) {
	const edited = pickBy(form.state.fieldMeta, (meta) => !!meta?.isDirty);
	return uniq(Object.keys(edited).map((name) => name.split(/[.[]/)[0] ?? name));
}

/**
 * The `onSubmit` of a form that edits a record. Sends only the fields that someone
 * edited here, so it never undoes what another person changed in the meantime. A
 * field that is now empty is sent as `null`.
 */
export function changedSubmit<Schema extends z.ZodObject>(
	schema: Schema,
	save: (changes: Changes<z.output<Schema>>) => unknown,
) {
	return async ({
		value,
		formApi,
	}: {
		value: z.input<Schema>;
		formApi: AnyFormApi;
	}) => {
		const values: Record<string, unknown> = schema.parse(value);
		const changes = mapValues(
			pick(values, editedFields(formApi)),
			(changed) => changed ?? null,
		);
		await save(changes as Changes<z.output<Schema>>);
		// What was just saved no longer counts as edited.
		formApi.reset(value, { keepDefaultValues: true });
	};
}
