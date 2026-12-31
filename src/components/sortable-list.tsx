import { arrayMove } from "@dnd-kit/sortable";
import { keyBy } from "es-toolkit";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "#/paraglide/messages";
import { IconTooltip } from "./icon-tooltip";
import { Button } from "./ui/button";
import {
	Sortable,
	SortableContent,
	SortableItem,
	SortableItemHandle,
} from "./ui/sortable";

type SortableListProps<Item> = {
	/** Names the list for screen readers. */
	label: string;
	items: Item[];
	getId: (item: Item) => string;
	/** Names an item for screen readers. */
	getLabel: (item: Item) => string;
	/** Gets all items in their new order. */
	onReorder: (items: Item[]) => void;
	children: (item: Item) => ReactNode;
};

/** A list that people sort by hand, with a mouse, by touch or with the keyboard. */
export function SortableList<Item>({
	label,
	items,
	getId,
	getLabel,
	onReorder,
	children,
}: SortableListProps<Item>) {
	const byId = keyBy(items, getId);

	return (
		<Sortable
			value={items.map(getId)}
			onMove={({ activeIndex, overIndex }) =>
				onReorder(arrayMove(items, activeIndex, overIndex))
			}
			getItemLabel={(id) => getLabel(byId[id])}
		>
			<SortableContent
				render={<ul aria-label={label} />}
				className="flex flex-col gap-2"
			>
				{items.map((item) => (
					<SortableItem
						key={getId(item)}
						value={getId(item)}
						render={<li />}
						className="flex items-center gap-2 rounded-lg border bg-card p-2 text-card-foreground data-dragging:z-10"
					>
						<IconTooltip label={m.sortable_move({ item: getLabel(item) })}>
							<SortableItemHandle
								className="touch-none"
								render={<Button variant="ghost" size="icon" />}
							>
								<GripVertical />
							</SortableItemHandle>
						</IconTooltip>
						<div className="min-w-0 flex-1">{children(item)}</div>
					</SortableItem>
				))}
			</SortableContent>
		</Sortable>
	);
}
