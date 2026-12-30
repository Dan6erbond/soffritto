import type { ReactElement } from "react";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "#/components/ui/alert-dialog";
import { m } from "#/paraglide/messages";

type ConfirmDialogProps = {
	/** The button that asks. */
	trigger: ReactElement;
	title: string;
	description: string;
	/** What happens, as a verb. Never "OK" or "Yes". */
	confirm: string;
	onConfirm: () => void;
};

/** Asks before something that can't be undone. */
export function ConfirmDialog({
	trigger,
	title,
	description,
	confirm,
	onConfirm,
}: ConfirmDialogProps) {
	return (
		<AlertDialog>
			<AlertDialogTrigger render={trigger} />
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{m.cancel()}</AlertDialogCancel>
					{/* Also closes the dialog, which AlertDialogAction doesn't. */}
					<AlertDialogCancel variant="destructive" onClick={onConfirm}>
						{confirm}
					</AlertDialogCancel>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
