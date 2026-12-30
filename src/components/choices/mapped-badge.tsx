import type { IconName } from "lucide-react/dynamic";
import type { ComponentProps } from "react";
import { Badge } from "#/components/ui/badge";
import { MappedIcon } from "./mapped-icon";

interface MappedBadgeProps<Key extends string>
	extends Omit<ComponentProps<typeof Badge>, "children"> {
	labels: Record<Key, () => string>;
	icons: Record<Key, IconName>;
	value: Key;
}

/** Shows one value of a choice list, with its icon and label. */
export function MappedBadge<Key extends string>({
	labels,
	icons,
	value,
	...props
}: MappedBadgeProps<Key>) {
	return (
		<Badge variant="secondary" {...props}>
			<MappedIcon icons={icons} value={value} className="size-3" />
			{labels[value]()}
		</Badge>
	);
}
