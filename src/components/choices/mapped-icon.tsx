import type { LucideProps } from "lucide-react";
import { DynamicIcon, type IconName } from "lucide-react/dynamic";
import { cn } from "#/lib/utils";

interface MappedIconProps<Key extends string>
	extends Omit<LucideProps, "ref" | "name"> {
	icons: Record<Key, IconName>;
	value: Key;
}

export function MappedIcon<Key extends string>({
	icons,
	value,
	className,
	...props
}: MappedIconProps<Key>) {
	const classes = cn("size-4 shrink-0", className);
	return (
		<DynamicIcon
			aria-hidden
			{...props}
			name={icons[value]}
			className={classes}
			// Keeps the space free until the icon has loaded.
			fallback={() => (
				<span aria-hidden className={cn("inline-block", classes)} />
			)}
		/>
	);
}
