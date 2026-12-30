import { Ban } from "lucide-react";
import { useState } from "react";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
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
import { Button } from "#/components/ui/button";
import { useSave } from "#/hooks/use-save";
import { type ListedUser, suspendSchema } from "#/lib/schemas/user";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

type SuspendDialogProps = { user: Pick<ListedUser, "_id" | "username"> };

/** The button that suspends someone, and its question. */
export function SuspendDialog({ user }: SuspendDialogProps) {
	const [open, setOpen] = useState(false);

	return (
		<AlertDialog open={open} onOpenChange={setOpen}>
			<AlertDialogTrigger
				render={
					<Button variant="outline" size="sm">
						<Ban />
						{m.user_suspend()}
					</Button>
				}
			/>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>
						{m.user_suspend_title({ username: user.username })}
					</AlertDialogTitle>
					<AlertDialogDescription>
						{m.user_suspend_description()}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<SuspendForm user={user} close={() => setOpen(false)} />
			</AlertDialogContent>
		</AlertDialog>
	);
}

function SuspendForm({
	user: { _id: userId, username },
	close,
}: SuspendDialogProps & { close: () => void }) {
	const suspend = useSave(api.admin.suspend, {
		saved: () => m.user_suspended({ username }),
	});
	const form = useAppForm({
		defaultValues: { reason: "" },
		validators: { onChange: suspendSchema },
		onSubmit: parsedSubmit(suspendSchema, async ({ reason }) => {
			await suspend.mutateAsync({ userId, reason });
			close();
		}),
	});

	return (
		<FormRoot form={form}>
			<form.AppField name="reason">
				{(field) => (
					<field.TextField
						label={m.field_suspend_reason()}
						description={m.field_suspend_reason_hint()}
					/>
				)}
			</form.AppField>
			<AlertDialogFooter>
				<AlertDialogCancel>{m.cancel()}</AlertDialogCancel>
				<form.SubmitButton variant="destructive">
					{m.user_suspend()}
				</form.SubmitButton>
			</AlertDialogFooter>
		</FormRoot>
	);
}
