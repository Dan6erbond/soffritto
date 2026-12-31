import type { ReactNode } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { useFieldContext } from "./form-context";
import { useFieldError } from "./use-field-error";

export interface FormFieldProps {
	label: string;
	description?: string;
}

/**
 * The label, description and mistake around the control of a form field. `children` gets
 * what the control needs to belong to them.
 */
export function FormField({
	label,
	description,
	children,
}: FormFieldProps & {
	children: (control: {
		id: string;
		"aria-labelledby": string;
		"aria-invalid": boolean;
		"aria-describedby": string | undefined;
	}) => ReactNode;
}) {
	const { name, form } = useFieldContext();
	// Two forms can be open at once, and both can have a field with this name.
	const id = `${form.formId}-${name}`;
	const error = useFieldError();

	return (
		<Field data-invalid={!!error}>
			<FieldLabel
				id={`${id}-label`}
				htmlFor={id}
				// Browsers do this only for their own controls, not for the editor.
				onClick={() => document.getElementById(id)?.focus()}
			>
				{label}
			</FieldLabel>
			{children({
				id,
				"aria-labelledby": `${id}-label`,
				"aria-invalid": !!error,
				"aria-describedby": error ? `${id}-error` : undefined,
			})}
			{description && <FieldDescription>{description}</FieldDescription>}
			{error && <FieldError id={`${id}-error`}>{error}</FieldError>}
		</Field>
	);
}
