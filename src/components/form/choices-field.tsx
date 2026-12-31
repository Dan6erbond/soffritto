import type { IconName } from "lucide-react/dynamic";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

interface ChoicesFieldProps<Key extends string> extends FormFieldProps {
	/** In the order to show them, such as the `options` of the schema. */
	choices: readonly Key[];
	labels: Record<Key, () => string>;
	icons: Record<Key, IconName>;
}

/** Any number of values of a short choice list, each a button that is on or off. */
export function ChoicesField<Key extends string>({
	choices,
	labels,
	icons,
	...props
}: ChoicesFieldProps<Key>) {
	const field = useFieldContext<Key[]>();

	return (
		<FormField {...props}>
			{(control) => (
				<ToggleGroup
					{...control}
					multiple
					variant="outline"
					size="sm"
					className="max-w-full flex-wrap"
					// The values are missing for a moment when their record leaves a list.
					value={field.state.value ?? []}
					onValueChange={(next) => {
						field.handleChange(choices.filter((key) => next.includes(key)));
						field.handleBlur();
					}}
				>
					{choices.map((choice) => (
						<ToggleGroupItem
							key={choice}
							value={choice}
							className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
						>
							<MappedIcon icons={icons} value={choice} />
							{labels[choice]()}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
		</FormField>
	);
}
