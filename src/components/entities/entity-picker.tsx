import { ChevronDown, Plus } from "lucide-react";
import { type ComponentProps, useRef, useState } from "react";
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
import type { Entity, EntityKind } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { type EntityTemplates, entityTypes } from "./entity-types";
import { useEntitySearch } from "./use-entity-search";

/** The value of the option that creates a record. Never the id of one. */
const CREATE = "create";

export interface EntityPickerProps {
	kind: EntityKind;
	/** The id of a record that isn't offered, such as the one that is being edited. */
	except?: string;
	/** The id of what is picked. */
	value: string | undefined;
	/** What the input shows while nobody is typing. */
	name: string;
	onPick: (picked: Entity | undefined) => void;
	/** Takes a record that others share, which `add` copies into the workspace. */
	onPickTemplate: (template: Entity, add: EntityTemplates["add"]) => void;
	/** Offers to create what isn't there yet, and gets its name. */
	onCreate?: (name: string) => void;
	/** Takes a name that someone typed and left as a new one, instead of dropping it. */
	keepsTyped?: boolean;
	/** From `FormField`, or a label. */
	control: Pick<
		ComponentProps<typeof ComboboxInput>,
		| "id"
		| "aria-label"
		| "aria-labelledby"
		| "aria-invalid"
		| "aria-describedby"
		| "onBlur"
	>;
}

/** Finds a record by its name while someone types. */
export function EntityPicker({
	kind,
	except,
	value,
	name: pickedName,
	onPick,
	onPickTemplate,
	onCreate,
	keepsTyped = false,
	control,
}: EntityPickerProps) {
	const localize = useLocalized();
	const { icon: Icon, useTemplates } = entityTypes[kind];
	/** Only while someone is searching. Otherwise the input shows what is picked. */
	const [typed, setTyped] = useState<string>();
	const hasPicked = useRef(false);
	const { found, isSearching, hasExactMatch } = useEntitySearch(
		kind,
		typed ?? "",
	);
	const templates = useTemplates(typed ?? "");
	const offered = found.filter(({ _id }) => _id !== except);
	const newName = typed?.trim() ?? "";
	const canCreate =
		!!onCreate &&
		!!newName &&
		!isSearching &&
		!templates.isSearching &&
		!hasExactMatch;
	const byId = (id: string | null) => (entity: Entity) => entity._id === id;
	const nameOf = (id: string) =>
		localize([...offered, ...templates.found].find(byId(id))?.name);
	const groups = [
		{ id: "offered", items: offered.map(({ _id }) => _id) },
		{
			id: "templates",
			title: templates.title,
			items: templates.found.map(({ _id }) => _id),
		},
		{ id: CREATE, items: canCreate ? [CREATE] : [] },
	].filter(({ items }) => items.length > 0);

	return (
		<Combobox
			items={groups}
			filter={null}
			value={value ?? null}
			onValueChange={(next) => {
				hasPicked.current = true;
				const template = templates.found.find(byId(next));
				if (next === CREATE) onCreate?.(newName);
				else if (template) onPickTemplate(template, templates.add);
				else onPick(offered.find(byId(next)));
			}}
			inputValue={typed ?? pickedName}
			onInputValueChange={(text, { reason }) => {
				if (reason !== "input-change") return;
				hasPicked.current = false;
				setTyped(text);
			}}
			onOpenChange={(open) => {
				if (open) return;
				if (keepsTyped && newName && !hasPicked.current) onCreate?.(newName);
				setTyped(undefined);
			}}
			itemToStringLabel={(id) =>
				id === value ? pickedName : (nameOf(id)?.value ?? "")
			}
			autoHighlight
		>
			<ComboboxInput
				{...control}
				showTrigger={false}
				showClear={value !== undefined}
			>
				{value && (
					<InputGroupAddon>
						<Icon />
					</InputGroupAddon>
				)}
				<InputGroupAddon align="inline-end" className="pointer-events-none">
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
												{m.entity_create({ name: newName })}
											</>
										) : (
											<>
												<Icon />
												<span lang={nameOf(id)?.language}>
													{nameOf(id)?.value}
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
	);
}
