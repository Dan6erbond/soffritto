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
	/** The button that asks. Without one, `isOpen` decides when to ask. */
	trigger?: ReactElement;
	isOpen?: boolean;
	title: string;
	description: string;
	/** What happens, as a verb. Never "OK" or "Yes". */
	confirm: string;
	onConfirm: () => void;
	/** What happens otherwise, if "Cancel" doesn't say it. */
	cancel?: string;
	onCancel?: () => void;
};

/** Asks before something that can't be undone. */
export function ConfirmDialog({
	trigger,
	isOpen,
	title,
	description,
	confirm,
	onConfirm,
	cancel = m.cancel(),
	onCancel,
}: ConfirmDialogProps) {
	return (
		<AlertDialog
			open={isOpen}
			onOpenChange={(open, { reason }) => {
				if (!open && reason === "escape-key") onCancel?.();
			}}
		>
			{trigger && <AlertDialogTrigger render={trigger} />}
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel onClick={onCancel}>{cancel}</AlertDialogCancel>
					{/* Also closes the dialog, which AlertDialogAction doesn't. */}
					<AlertDialogCancel variant="destructive" onClick={onConfirm}>
						{confirm}
					</AlertDialogCancel>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
