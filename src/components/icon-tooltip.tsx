import type { ReactElement } from "react";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";

type IconTooltipProps = {
	label: string;
	/** The button. It gets the label for screen readers, too. */
	children: ReactElement;
};

/** Goes around every button that shows only an icon, and says what it does. */
export function IconTooltip({ label, children }: IconTooltipProps) {
	return (
		<Tooltip>
			<TooltipTrigger aria-label={label} render={children} />
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}
