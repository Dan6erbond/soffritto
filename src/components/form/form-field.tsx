import type { ReactNode } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { useFieldContext } from "./form-context";
import { validationText } from "./validation-text";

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
	const { name, form, state } = useFieldContext();
	const { isBlurred, errors } = state.meta;
	const submitted = form.state.submissionAttempts > 0;
	const message: string | undefined = errors[0]?.message;
	const error =
		message && (isBlurred || submitted) ? validationText(message) : undefined;

	return (
		<Field data-invalid={!!error}>
			<FieldLabel
				id={`${name}-label`}
				htmlFor={name}
				// Browsers do this only for their own controls, not for the editor.
				onClick={() => document.getElementById(name)?.focus()}
			>
				{label}
			</FieldLabel>
			{children({
				id: name,
				"aria-labelledby": `${name}-label`,
				"aria-invalid": !!error,
				"aria-describedby": error ? `${name}-error` : undefined,
			})}
			{description && <FieldDescription>{description}</FieldDescription>}
			{error && <FieldError id={`${name}-error`}>{error}</FieldError>}
		</Field>
	);
}
