import { useSelector } from "@tanstack/react-form";
import { useBlocker } from "@tanstack/react-router";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { Button } from "#/components/ui/button";
import { useFormatDate } from "#/hooks/use-format-date";
import { m } from "#/paraglide/messages";
import { useFormContext } from "./form-context";
import { SubmitButton } from "./submit-button";
import type { Draft } from "./use-draft";

/**
 * Stays at the bottom while a long form has unsaved changes, to save or discard them.
 * Asks before someone leaves with some, and offers those from an earlier visit.
 */
export function UnsavedChangesBar({ draft }: { draft: Draft }) {
	const form = useFormContext();
	const formatDate = useFormatDate();
	const hasChanges = useSelector(form.store, (state) => !state.isDefaultValue);
	const hasUnsaved = () =>
		!form.state.isDefaultValue &&
		// The form leaves by itself while it's being saved.
		!form.state.isSubmitting &&
		!form.state.isSubmitSuccessful;
	const blocker = useBlocker({
		shouldBlockFn: hasUnsaved,
		enableBeforeUnload: hasUnsaved,
		withResolver: true,
	});

	return (
		<>
			{hasChanges && (
				<section
					aria-label={m.unsaved_title()}
					// Above the navigation on phones.
					className="sticky bottom-18 z-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-popover px-4 py-3 text-popover-foreground shadow-lg md:bottom-4"
				>
					<p className="text-sm font-medium">{m.unsaved_title()}</p>
					<div className="ml-auto flex gap-2">
						<ConfirmDialog
							trigger={<Button variant="ghost">{m.discard()}</Button>}
							title={m.unsaved_discard_title()}
							description={m.unsaved_discard_description()}
							confirm={m.discard()}
							onConfirm={() => {
								draft.discard();
								form.reset();
							}}
						/>
						<SubmitButton>{m.save()}</SubmitButton>
					</div>
				</section>
			)}
			<ConfirmDialog
				isOpen={blocker.status === "blocked"}
				title={m.unsaved_leave_title()}
				description={m.unsaved_leave_description()}
				confirm={m.unsaved_leave()}
				onConfirm={() => blocker.proceed?.()}
				cancel={m.unsaved_stay()}
				onCancel={() => blocker.reset?.()}
			/>
			<ConfirmDialog
				isOpen={draft.offered !== null}
				title={m.draft_title()}
				description={m.draft_description({
					date: formatDate(draft.offered?.savedAt ?? 0),
				})}
				confirm={m.discard()}
				onConfirm={draft.discard}
				cancel={m.draft_continue()}
				onCancel={() => draft.restore(form)}
			/>
		</>
	);
}
