import { useSelector } from "@tanstack/react-form";
import { isEqual, keyBy } from "es-toolkit";
import type { ReactNode } from "react";
import { SortableList } from "#/components/sortable-list";
import { useFieldContext } from "./form-context";

interface SortedListFieldProps<Item> {
	/** Names the list for screen readers. */
	label: string;
	/** Names an item for screen readers. */
	getLabel: (item: Item, index: number) => string;
	/** The fields of one item. `path` is where they are in the form. */
	children: (item: {
		id: string;
		index: number;
		path: string;
		remove: () => void;
	}) => ReactNode;
}

/**
 * A list of groups of fields that people sort by hand. Give the `AppField` around it
 * `mode="array"`, or typing in one item renders all of them.
 */
export function SortedListField<Item extends { id: string }>({
	label,
	getLabel,
	children,
}: SortedListFieldProps<Item>) {
	const field = useFieldContext<Item[]>();
	const items = useSelector(
		field.store,
		({ value }) =>
			value.map((item, index) => ({
				id: item.id,
				index,
				label: getLabel(item, index),
			})),
		{ compare: isEqual },
	);
	if (items.length === 0) return null;

	return (
		<SortableList
			label={label}
			items={items}
			getId={({ id }) => id}
			getLabel={(item) => item.label}
			onReorder={(sorted) => {
				const byId = keyBy(field.state.value, ({ id }) => id);
				field.handleChange(sorted.map(({ id }) => byId[id]));
			}}
		>
			{({ id, index }) =>
				children({
					id,
					index,
					path: `${field.name}[${index}]`,
					remove: () => void field.removeValue(index),
				})
			}
		</SortableList>
	);
}
