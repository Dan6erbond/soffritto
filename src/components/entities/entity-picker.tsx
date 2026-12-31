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
import type { Entity, EntityKind } from "#/lib/schemas/entity";
import { m } from "#/paraglide/messages";
import { entityTypes } from "./entity-types";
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
	onCreate,
	keepsTyped = false,
	control,
}: EntityPickerProps) {
	const localize = useLocalized();
	const { icon: Icon } = entityTypes[kind];
	/** Only while someone is searching. Otherwise the input shows what is picked. */
	const [typed, setTyped] = useState<string>();
	const hasPicked = useRef(false);
	const { found, isSearching, hasExactMatch } = useEntitySearch(
		kind,
		typed ?? "",
	);
	const offered = found.filter(({ _id }) => _id !== except);
	const newName = typed?.trim() ?? "";
	const canCreate = !!onCreate && !!newName && !isSearching && !hasExactMatch;
	const nameOf = (id: string) =>
		localize(offered.find(({ _id }) => _id === id)?.name);

	return (
		<Combobox
			items={[...offered.map(({ _id }) => _id), ...(canCreate ? [CREATE] : [])]}
			filter={null}
			value={value ?? null}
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
					{isSearching ? m.searching() : m.filter_option_none()}
				</ComboboxEmpty>
				<ComboboxList>
					{(id: string) =>
						id === CREATE ? (
							<ComboboxItem key={id} value={id}>
								<Plus />
								{m.entity_create({ name: newName })}
							</ComboboxItem>
						) : (
							<ComboboxItem key={id} value={id}>
								<Icon />
								<span lang={nameOf(id)?.language}>{nameOf(id)?.value}</span>
							</ComboboxItem>
						)
					}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}
