import type { ReactNode } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";

interface ChoiceToggleProps<Value extends string> {
	label: string;
	choices: readonly Value[];
	value: Value;
	onValueChange: (value: Value) => void;
	/** Needed if the choices show only icons. */
	iconLabels?: Record<Value, () => string>;
	children: (choice: Value) => ReactNode;
}

/** A row of buttons, of which exactly one is on. */
export function ChoiceToggle<Value extends string>({
	label,
	choices,
	value,
	onValueChange,
	iconLabels,
	children,
}: ChoiceToggleProps<Value>) {
	return (
		<ToggleGroup
			aria-label={label}
			variant="outline"
			size="sm"
			className="max-w-full flex-wrap"
			value={[value]}
			onValueChange={([next]) => {
				// Nothing is on after a click on the one that was.
				const choice = choices.find((choice) => choice === next);
				if (choice) onValueChange(choice);
			}}
		>
			{choices.map((choice) => {
				const item = (
					<ToggleGroupItem
						key={choice}
						value={choice}
						className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
					>
						{children(choice)}
					</ToggleGroupItem>
				);
				return iconLabels ? (
					<IconTooltip key={choice} label={iconLabels[choice]()}>
						{item}
					</IconTooltip>
				) : (
					item
				);
			})}
		</ToggleGroup>
	);
}
