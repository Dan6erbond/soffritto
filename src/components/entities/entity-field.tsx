import { ChevronDown, Plus } from "lucide-react";
import { Suspense, useContext, useState } from "react";
import { useFieldContext } from "#/components/form/form-context";
import { FormField, type FormFieldProps } from "#/components/form/form-field";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "#/components/ui/combobox";
import { InputGroupAddon } from "#/components/ui/input-group";
import { useLocalized } from "#/hooks/use-localized";
import type { EntityKind } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { CreateEntityContext } from "./create-entity";
import { entityTypes } from "./entity-types";
import { useEntitySearch } from "./use-entity-search";

/** The value of the option that creates a record. Never the id of one. */
const CREATE = "create";

interface EntityFieldProps extends FormFieldProps {
	kind: EntityKind;
	/** The id of a record that isn't offered, such as the one that is being edited. */
	except?: string;
}

/**
 * Picks a record by searching for its name, and stores its id. What isn't there yet can
 * be created on the way, while the form keeps what was entered.
 */
export function EntityField({ kind, except, ...props }: EntityFieldProps) {
	const field = useFieldContext<string | undefined>();
	const localize = useLocalized();
	const { icon: Icon, useEntity } = entityTypes[kind];
	const Create = useContext(CreateEntityContext)[kind];
	const value = field.state.value ?? null;
	const picked = useEntity(field.state.value);
	/** Only while someone is searching. Otherwise the input shows what is picked. */
	const [typed, setTyped] = useState<string>();
	const [newName, setNewName] = useState<string>();

	const { found, isSearching, hasExactMatch } = useEntitySearch(
		kind,
		typed ?? "",
	);
	const offered = found.filter(({ _id }) => _id !== except);
	const canCreate =
		!!Create && !!typed?.trim() && !isSearching && !hasExactMatch;
	const names = new Map(
		[...offered, ...(picked ? [picked] : [])].map(({ _id, name }) => [
			_id,
			localize(name),
		]),
	);
	const pickedName = (value && names.get(value)?.value) ?? "";

	return (
		<>
			<FormField {...props}>
				{(control) => (
					<Combobox
						items={[
							...offered.map(({ _id }) => _id),
							...(canCreate ? [CREATE] : []),
						]}
						filter={null}
						value={value}
						onValueChange={(next) => {
							if (next === CREATE) setNewName(typed?.trim());
							else field.handleChange(next ?? undefined);
						}}
						inputValue={typed ?? pickedName}
						onInputValueChange={(text, { reason }) => {
							if (reason === "input-change") setTyped(text);
						}}
						onOpenChange={(open) => {
							if (!open) setTyped(undefined);
						}}
						itemToStringLabel={(id) => names.get(id)?.value ?? ""}
						autoHighlight
					>
						<ComboboxInput
							{...control}
							showTrigger={false}
							showClear={value !== null}
							onBlur={field.handleBlur}
						>
							{value && (
								<InputGroupAddon>
									<Icon />
								</InputGroupAddon>
							)}
							<InputGroupAddon
								align="inline-end"
								className="pointer-events-none"
							>
								<ChevronDown />
							</InputGroupAddon>
						</ComboboxInput>
						<ComboboxContent>
							<ComboboxEmpty>
								{isSearching ? m.searching() : m.filter_option_none()}
							</ComboboxEmpty>
							<ComboboxList>
								{(id: string) =>
									id === CREATE ? (
										<ComboboxItem key={id} value={id}>
											<Plus />
											{m.entity_create({ name: typed?.trim() ?? "" })}
										</ComboboxItem>
									) : (
										<ComboboxItem key={id} value={id}>
											<Icon />
											<span lang={names.get(id)?.language}>
												{names.get(id)?.value}
											</span>
										</ComboboxItem>
									)
								}
							</ComboboxList>
						</ComboboxContent>
					</Combobox>
				)}
			</FormField>
			{Create && newName !== undefined && (
				<Suspense>
					<Create
						name={newName}
						onCreated={(id) => {
							field.handleChange(id);
							setNewName(undefined);
						}}
						leave={() => setNewName(undefined)}
					/>
				</Suspense>
			)}
		</>
	);
}
