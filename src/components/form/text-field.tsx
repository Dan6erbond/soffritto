import { useHydrated } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { useFieldContext } from "./form-context";
import { validationText } from "./validation-text";

type TextFieldProps = Omit<
	ComponentProps<typeof Input>,
	"value" | "onChange" | "onBlur" | "id" | "name"
> & { label: string; description?: string };

export function TextField({ label, description, ...props }: TextFieldProps) {
	const field = useFieldContext<string>();
	const hydrated = useHydrated();
	const { isBlurred, errors } = field.state.meta;
	const submitted = field.form.state.submissionAttempts > 0;
	const message: string | undefined = errors[0]?.message;
	const error =
		message && (isBlurred || submitted) ? validationText(message) : undefined;

	return (
		<Field data-invalid={!!error}>
			<FieldLabel htmlFor={field.name}>{label}</FieldLabel>
			<Input
				{...props}
				// Text typed before React takes over the page would be lost.
				readOnly={!hydrated || props.readOnly}
				id={field.name}
				name={field.name}
				value={field.state.value}
				aria-invalid={!!error}
				aria-describedby={error ? `${field.name}-error` : undefined}
				onBlur={field.handleBlur}
				onChange={(event) => field.handleChange(event.target.value)}
			/>
			{description && <FieldDescription>{description}</FieldDescription>}
			{error && <FieldError id={`${field.name}-error`}>{error}</FieldError>}
		</Field>
	);
}
