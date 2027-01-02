import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import type { EditorProps } from "#/components/rich-text/editor";
import { RichTextNodes } from "#/components/rich-text/rich-text";
import { type EditorSize, editorArea } from "#/components/rich-text/theme";
import { type EditorState, emptyRichText } from "#/lib/schemas/rich-text";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

const Editor = lazy(() => import("#/components/rich-text/editor"));

/**
 * Formatted text in a form whose schema uses `emptyRichText`. `small` suits a step or a
 * comment, `full` a longer text with headings.
 */
export function RichTextField({
	size = "full",
	autoFocus,
	onPasteText,
	placeholder: _placeholder,
	...props
}: FormFieldProps &
	Pick<EditorProps, "autoFocus" | "onPasteText"> & {
		size?: EditorSize;
		/** From `LocalizedField`, for inputs without formats. */
		placeholder?: string;
	}) {
	const field = useFieldContext<EditorState | undefined>();
	// Has to stay the same one, or the editor would start over on every render.
	const [empty] = useState(emptyRichText);
	const { value = empty } = field.state;
	const loading = (
		<>
			<div className="h-9 border-b" />
			<div className={editorArea[size]}>
				<RichTextNodes nodes={value.root.children} />
			</div>
		</>
	);

	return (
		<FormField {...props}>
			{(control) => (
				<div className="rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-aria-invalid:border-destructive dark:bg-input/30">
					<ClientOnly fallback={loading}>
						<Suspense fallback={loading}>
							<Editor
								{...control}
								size={size}
								autoFocus={autoFocus}
								onPasteText={onPasteText}
								value={value}
								onChange={field.handleChange}
								onBlur={field.handleBlur}
							/>
						</Suspense>
					</ClientOnly>
				</div>
			)}
		</FormField>
	);
}
