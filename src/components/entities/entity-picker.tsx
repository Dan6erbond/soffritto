import { ChevronDown, Plus } from "lucide-react";
import { type ComponentProps, useRef, useState } from "react";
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
import type { Entity, EntityKind, EntityRef } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { entityTypes } from "./entity-types";
import { useEntitySearch } from "./use-entity-search";

/** The value of the option that creates a record. Never the id of one. */
const CREATE = "create";

export interface EntityPickerProps {
	/** Those of the first kind come first, among equally good matches. */
	kinds: EntityKind[];
	/** The id of a record that isn't offered, such as the one that is being edited. */
	except?: string;
	/** What is picked. */
	value: EntityRef | undefined;
	/** What the input shows while nobody is typing. */
	name: string;
	onPick: (picked: (Entity & Pick<EntityRef, "kind">) | undefined) => void;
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
	kinds,
	except,
	value,
	name: pickedName,
	onPick,
	onCreate,
	keepsTyped = false,
	control,
}: EntityPickerProps) {
	const localize = useLocalized();
	/** Only while someone is searching. Otherwise the input shows what is picked. */
	const [typed, setTyped] = useState<string>();
	const hasPicked = useRef(false);
	const { found, isSearching, hasExactMatch } = useEntitySearch(
		kinds,
		typed ?? "",
	);
	const offered = found.filter(({ _id }) => _id !== except);
	const newName = typed?.trim() ?? "";
	const canCreate = !!onCreate && !!newName && !isSearching && !hasExactMatch;
	const Icon = value && entityTypes[value.kind].icon;
	const nameOf = (id: string) =>
		localize(offered.find(({ _id }) => _id === id)?.name);

	return (
		<Combobox
			items={[...offered.map(({ _id }) => _id), ...(canCreate ? [CREATE] : [])]}
			filter={null}
			value={value?.id ?? null}
			onValueChange={(next) => {
				hasPicked.current = true;
				if (next === CREATE) onCreate?.(newName);
				else onPick(offered.find(({ _id }) => _id === next));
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
				id === value?.id ? pickedName : (nameOf(id)?.value ?? "")
			}
			autoHighlight
		>
			<ComboboxInput
				{...control}
				showTrigger={false}
				showClear={value !== undefined}
			>
				{Icon && (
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
					{isSearching ? m.searching() : m.filter_option_none()}
				</ComboboxEmpty>
				<ComboboxList>
					{(id: string) => {
						const kind = offered.find(({ _id }) => _id === id)?.kind;
						const OptionIcon = kind ? entityTypes[kind].icon : Plus;
						return (
							<ComboboxItem key={id} value={id}>
								<OptionIcon />
								{kind ? (
									<span lang={nameOf(id)?.language}>{nameOf(id)?.value}</span>
								) : (
									m.entity_create({ name: newName })
								)}
							</ComboboxItem>
						);
					}}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}
