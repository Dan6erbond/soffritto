import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { Switch } from "#/components/ui/switch";
import { useFieldContext } from "./form-context";
import type { FormFieldProps } from "./form-field";

/** Something that is on or off. */
export function SwitchField({ label, description }: FormFieldProps) {
	const field = useFieldContext<boolean | undefined>();
	const id = `${field.form.formId}-${field.name}`;
	return (
		<Field orientation="horizontal" className="w-auto">
			<Switch
				id={id}
				aria-describedby={description ? `${id}-description` : undefined}
				checked={field.state.value ?? false}
				onCheckedChange={(next) => field.handleChange(next)}
				onBlur={field.handleBlur}
			/>
			<div>
				<FieldLabel htmlFor={id}>{label}</FieldLabel>
				{description && (
					<FieldDescription id={`${id}-description`}>
						{description}
					</FieldDescription>
				)}
			</div>
		</Field>
	);
}
