import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { ConfirmDialog } from "./confirm-dialog";
import { Button } from "./ui/button";

/** Something people can do with a record. A hook such as `useIngredientActions` lists them. */
export type RecordAction = {
	label: string;
	icon: LucideIcon;
	run: () => void;
	isPending?: boolean;
	/** Asks first, for what can't be undone. */
	confirm?: { title: string; description: string };
};

/** A button for each action. */
export function ActionButtons({
	actions,
	variant = "outline",
}: {
	actions: RecordAction[];
	variant?: ComponentProps<typeof Button>["variant"];
}) {
	return actions.map(({ label, icon: Icon, run, isPending, confirm }) => {
		const button = (
			<Button
				key={label}
				variant={variant}
				disabled={isPending}
				onClick={confirm ? undefined : run}
			>
				<Icon />
				{label}
			</Button>
		);
		if (!confirm) return button;
		return (
			<ConfirmDialog
				key={label}
				trigger={button}
				title={confirm.title}
				description={confirm.description}
				confirm={label}
				onConfirm={run}
			/>
		);
	});
}
