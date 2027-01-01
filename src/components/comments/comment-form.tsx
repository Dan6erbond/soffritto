import { z } from "zod";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { StarsInput } from "#/components/stars";
import { Button } from "#/components/ui/button";
import { Toggle } from "#/components/ui/toggle";
import { type ShownComment, starsSchema } from "#/lib/schemas/comment";
import { richTextCodec } from "#/lib/schemas/rich-text";
import { m } from "#/paraglide/messages";

const commentFormSchema = z.object({
	text: richTextCodec,
	stars: starsSchema.optional(),
	isIdea: z.boolean(),
});

export type CommentValues = z.output<typeof commentFormSchema>;

/** Writes a comment, or an answer, which has only a text. Also changes one. */
export function CommentForm({
	comment,
	isAnswer = false,
	onSave,
	onCancel,
}: {
	/** The one to change. Missing for a new one. */
	comment?: ShownComment;
	isAnswer?: boolean;
	onSave: (values: CommentValues) => Promise<unknown>;
	onCancel?: () => void;
}) {
	const defaultValues: z.input<typeof commentFormSchema> = z.encode(
		commentFormSchema,
		{ text: comment?.text, stars: comment?.stars, isIdea: false },
	);
	const form = useAppForm({
		defaultValues,
		validators: { onChange: commentFormSchema },
		onSubmit: parsedSubmit(commentFormSchema, async (values) => {
			await onSave(values);
			form.reset();
		}),
	});

	return (
		<FormRoot form={form}>
			<form.AppField name="text">
				{(field) => (
					<field.RichTextField
						size="small"
						autoFocus={isAnswer || comment !== undefined}
						label={isAnswer ? m.comment_answer() : m.comment_text()}
					/>
				)}
			</form.AppField>
			<div className="flex flex-wrap items-center gap-2">
				{!isAnswer && (
					<form.Field name="stars">
						{({ state, handleChange }) => (
							<StarsInput value={state.value} onChange={handleChange} />
						)}
					</form.Field>
				)}
				{!isAnswer && !comment && (
					<form.Field name="isIdea">
						{({ state, handleChange }) => (
							<Toggle
								variant="outline"
								pressed={state.value}
								onPressedChange={(isIdea) => handleChange(isIdea)}
							>
								{m.comment_idea()}
							</Toggle>
						)}
					</form.Field>
				)}
				<div className="ml-auto flex gap-2">
					{onCancel && (
						<Button type="button" variant="ghost" onClick={onCancel}>
							{m.cancel()}
						</Button>
					)}
					<form.SubmitButton>
						{comment ? m.save() : m.comment_send()}
					</form.SubmitButton>
				</div>
			</div>
		</FormRoot>
	);
}
