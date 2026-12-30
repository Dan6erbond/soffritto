import { useHydrated } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { Input } from "#/components/ui/input";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

type TextFieldProps = Omit<
	ComponentProps<typeof Input>,
	"value" | "onChange" | "onBlur" | "id" | "name"
> &
	FormFieldProps;

export function TextField({ label, description, ...props }: TextFieldProps) {
	const field = useFieldContext<string | undefined>();
	const hydrated = useHydrated();

	return (
		<FormField label={label} description={description}>
			{(control) => (
				<Input
					{...props}
					{...control}
					// Text typed before React takes over the page would be lost.
					readOnly={!hydrated || props.readOnly}
					name={field.name}
					value={field.state.value ?? ""}
					onBlur={field.handleBlur}
					onChange={(event) => field.handleChange(event.target.value)}
				/>
			)}
		</FormField>
	);
}
