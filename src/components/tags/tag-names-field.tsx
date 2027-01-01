import { Plus } from "lucide-react";
import { useState } from "react";
import { useFieldContext } from "#/components/form/form-context";
import { FormField, type FormFieldProps } from "#/components/form/form-field";
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxItem,
	ComboboxList,
	ComboboxValue,
	useComboboxAnchor,
} from "#/components/ui/combobox";
import { useTags } from "#/hooks/use-tags";
import { foldText } from "#/lib/fold-text";
import { m } from "#/paraglide/messages";

/**
 * Tags of the workspace, and new ones. The field holds their names, and saving finds or
 * creates the tags, so that a form that's never saved leaves none behind.
 */
export function TagNamesField(props: FormFieldProps) {
	const field = useFieldContext<string[]>();
	const anchor = useComboboxAnchor();
	const [typed, setTyped] = useState("");
	const known = useTags().map(({ name }) => name);

	const wanted = foldText(typed.trim());
	const names = [...new Set([...known, ...field.state.value])];
	const found = names.filter((name) => foldText(name).includes(wanted));
	const isNew = wanted && !names.some((name) => foldText(name) === wanted);
	const offered = isNew ? [...found, typed.trim()] : found;

	return (
		<FormField {...props}>
			{(control) => (
				<Combobox
					multiple
					items={offered}
					filter={null}
					value={field.state.value}
					onValueChange={(next) => {
						field.handleChange(next);
						setTyped("");
					}}
					inputValue={typed}
					onInputValueChange={setTyped}
					autoHighlight
				>
					<ComboboxChips ref={anchor}>
						<ComboboxValue>
							{(picked: string[]) =>
								picked.map((name) => (
									<ComboboxChip key={name} aria-label={name}>
										{name}
									</ComboboxChip>
								))
							}
						</ComboboxValue>
						<ComboboxChipsInput {...control} onBlur={field.handleBlur} />
					</ComboboxChips>
					<ComboboxContent anchor={anchor}>
						<ComboboxList>
							{(name: string) => (
								<ComboboxItem key={name} value={name}>
									{isNew && name === typed.trim() ? (
										<>
											<Plus />
											{m.entity_create({ name })}
										</>
									) : (
										name
									)}
								</ComboboxItem>
							)}
						</ComboboxList>
					</ComboboxContent>
				</Combobox>
			)}
		</FormField>
	);
}
