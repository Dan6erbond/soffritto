import { ChevronDown } from "lucide-react";
import type { IconName } from "lucide-react/dynamic";
import { MappedIcon } from "#/components/choices/mapped-icon";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "#/components/ui/combobox";
import { InputGroupAddon } from "#/components/ui/input-group";
import { m } from "#/paraglide/messages";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

interface ChoiceFieldProps<Key extends string> extends FormFieldProps {
	/** In the order to show them, such as the `options` of the schema. */
	choices: readonly Key[];
	labels: Record<Key, () => string>;
	icons: Record<Key, IconName>;
	/** Says what counts while nothing is picked, and lets people go back to that. */
	fallback?: Key;
}

/** Picks one value of a choice list, which people can search by typing. */
export function ChoiceField<Key extends string>({
	choices,
	labels,
	icons,
	fallback,
	...props
}: ChoiceFieldProps<Key>) {
	const field = useFieldContext<Key | null | undefined>();
	const { value } = field.state;
	const shown = value ?? fallback;

	return (
		<FormField {...props}>
			{(control) => (
				<Combobox
					items={choices}
					value={value ?? null}
					onValueChange={(next) =>
						field.handleChange(next ?? (fallback ? undefined : null))
					}
					itemToStringLabel={(choice) => labels[choice]()}
					autoHighlight
				>
					<ComboboxInput
						{...control}
						showTrigger={false}
						showClear={!!fallback && !!value}
						placeholder={fallback && labels[fallback]()}
						onBlur={field.handleBlur}
					>
						{shown && (
							<InputGroupAddon>
								<MappedIcon icons={icons} value={shown} />
							</InputGroupAddon>
						)}
						<InputGroupAddon align="inline-end" className="pointer-events-none">
							<ChevronDown />
						</InputGroupAddon>
					</ComboboxInput>
					<ComboboxContent>
						<ComboboxEmpty>{m.filter_option_none()}</ComboboxEmpty>
						<ComboboxList>
							{(choice: Key) => (
								<ComboboxItem key={choice} value={choice}>
									<MappedIcon icons={icons} value={choice} />
									{labels[choice]()}
								</ComboboxItem>
							)}
						</ComboboxList>
					</ComboboxContent>
				</Combobox>
			)}
		</FormField>
	);
}
