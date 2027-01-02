import { Plus } from "lucide-react";
import { useState } from "react";
import { useFieldContext } from "#/components/form/form-context";
import { FormField, type FormFieldProps } from "#/components/form/form-field";
import { LoadMore } from "#/components/lists/list-view";
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxCollection,
	ComboboxContent,
	ComboboxItem,
	ComboboxList,
	ComboboxValue,
	useComboboxAnchor,
} from "#/components/ui/combobox";
import { useRecordSearch } from "#/hooks/use-record-search";
import { useWorkspace } from "#/hooks/use-workspace";
import { foldText } from "#/lib/fold-text";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/**
 * Tags of the workspace, and new ones. The field holds their names, and saving finds or
 * creates the tags, so that a form that's never saved leaves none behind.
 */
export function TagNamesField(props: FormFieldProps) {
	const field = useFieldContext<string[]>();
	const anchor = useComboboxAnchor();
	const [typed, setTyped] = useState("");
	const { _id: workspaceId } = useWorkspace();
	const { found, isSearching, hasExactMatch, isDone, ...paging } =
		useRecordSearch(api.tags.search, { workspaceId }, typed);

	const newName = typed.trim();
	const isNamed = (name: string) => foldText(name) === foldText(newName);
	const isNew =
		newName &&
		!isSearching &&
		!hasExactMatch &&
		!field.state.value.some(isNamed);
	const offered = found.map(({ name }) => name);
	if (isNew) offered.push(newName);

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
							<ComboboxCollection>
								{(name: string) => (
									<ComboboxItem key={name} value={name}>
										{isNew && name === newName ? (
											<>
												<Plus />
												{m.entity_create({ name })}
											</>
										) : (
											name
										)}
									</ComboboxItem>
								)}
							</ComboboxCollection>
							{!isDone && <LoadMore list={paging} />}
						</ComboboxList>
					</ComboboxContent>
				</Combobox>
			)}
		</FormField>
	);
}
