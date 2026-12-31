import { ChevronDown, Plus } from "lucide-react";
import { Suspense, useContext, useState } from "react";
import { useFieldContext } from "#/components/form/form-context";
import { FormField, type FormFieldProps } from "#/components/form/form-field";
import {
	Combobox,
	ComboboxCollection,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxGroup,
	ComboboxInput,
	ComboboxItem,
	ComboboxLabel,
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
	const { icon: Icon, useEntity, useTemplates } = entityTypes[kind];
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
	const templates = useTemplates(typed ?? "");
	const offered = found.filter(({ _id }) => _id !== except);
	const canCreate =
		!!Create &&
		!!typed?.trim() &&
		!isSearching &&
		!templates.isSearching &&
		!hasExactMatch;
	const groups = [
		{ id: "offered", items: offered.map(({ _id }) => _id) },
		{
			id: "templates",
			title: templates.title,
			items: templates.found.map(({ _id }) => _id),
		},
		{ id: CREATE, items: canCreate ? [CREATE] : [] },
	].filter(({ items }) => items.length > 0);
	const names = new Map(
		[...offered, ...templates.found, ...(picked ? [picked] : [])].map(
			({ _id, name }) => [_id, localize(name)],
		),
	);
	const pickedName = (value && names.get(value)?.value) ?? "";

	async function pick(id: string | null) {
		if (id === CREATE) return setNewName(typed?.trim());
		const isTemplate = templates.found.some(({ _id }) => _id === id);
		field.handleChange(
			id && isTemplate ? await templates.add(id) : (id ?? undefined),
		);
	}

	return (
		<>
			<FormField {...props}>
				{(control) => (
					<Combobox
						items={groups}
						filter={null}
						value={value}
						onValueChange={pick}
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
								{isSearching || templates.isSearching
									? m.searching()
									: m.filter_option_none()}
							</ComboboxEmpty>
							<ComboboxList>
								{({ id: groupId, title, items }: (typeof groups)[number]) => (
									<ComboboxGroup key={groupId} items={items}>
										{title && <ComboboxLabel>{title}</ComboboxLabel>}
										<ComboboxCollection>
											{(id: string) => (
												<ComboboxItem key={id} value={id}>
													{id === CREATE ? (
														<>
															<Plus />
															{m.entity_create({ name: typed?.trim() ?? "" })}
														</>
													) : (
														<>
															<Icon />
															<span lang={names.get(id)?.language}>
																{names.get(id)?.value}
															</span>
														</>
													)}
												</ComboboxItem>
											)}
										</ComboboxCollection>
									</ComboboxGroup>
								)}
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
