import { AutoFocusPlugin } from "@lexical/react/LexicalAutoFocusPlugin";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import {
	$getSelection,
	COMMAND_PRIORITY_HIGH,
	defineExtension,
	HISTORY_MERGE_TAG,
	PASTE_COMMAND,
} from "lexical";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import type { EditorState } from "#/lib/schemas/rich-text";
import { richTextExtension } from "./extension";
import { MentionMenu } from "./mention-menu";
import { type EditorSize, editorArea } from "./theme";
import { Toolbar } from "./toolbar";

export interface EditorProps
	extends Pick<
		ComponentProps<"div">,
		"id" | "aria-labelledby" | "aria-invalid" | "aria-describedby"
	> {
	value: EditorState;
	onChange: (value: EditorState) => void;
	onBlur: () => void;
	size: EditorSize;
	/** Puts the cursor in it as soon as it's there. */
	autoFocus?: boolean;
	/** Gets the text of a paste, and returns what goes into this editor instead. */
	onPasteText?: (text: string) => string | undefined;
}

/** Use `RichTextField` in a form. It loads this only when someone edits. */
export default function Editor({
	value,
	onChange,
	size,
	autoFocus,
	onPasteText,
	...props
}: EditorProps) {
	const [extension] = useState(() =>
		defineExtension({
			name: "soffritto/editor",
			dependencies: [richTextExtension],
			$initialEditorState: JSON.stringify(value),
		}),
	);
	return (
		<LexicalExtensionComposer extension={extension} contentEditable={null}>
			<Toolbar size={size} />
			<ContentEditable className={editorArea[size]} {...props} />
			<MentionMenu />
			{autoFocus && <AutoFocusPlugin />}
			{onPasteText && <PasteText onPasteText={onPasteText} />}
			<ValueSync value={value} onChange={onChange} />
		</LexicalExtensionComposer>
	);
}

/** Lets the place that the editor is in take over a paste of plain text. */
function PasteText({
	onPasteText,
}: {
	onPasteText: (text: string) => string | undefined;
}) {
	const [editor] = useLexicalComposerContext();
	useEffect(
		() =>
			editor.registerCommand(
				PASTE_COMMAND,
				(event) => {
					const data = "clipboardData" in event ? event.clipboardData : null;
					// From another editor, it has mentions and formats to keep.
					if (!data || data.types.includes("application/x-lexical-editor")) {
						return false;
					}
					const text = onPasteText(data.getData("text/plain"));
					if (text === undefined) return false;
					event.preventDefault();
					$getSelection()?.insertRawText(text);
					return true;
				},
				COMMAND_PRIORITY_HIGH,
			),
		[editor, onPasteText],
	);
	return null;
}

/** Tells the form about edits, and shows a value that someone else set, such as a reset. */
function ValueSync({
	value,
	onChange,
}: Pick<EditorProps, "value" | "onChange">) {
	const [editor] = useLexicalComposerContext();
	const shown = useRef(value);

	useEffect(() => {
		if (shown.current === value) return;
		shown.current = value;
		// The tag keeps this from counting as an edit.
		editor.setEditorState(editor.parseEditorState(JSON.stringify(value)), {
			tag: HISTORY_MERGE_TAG,
		});
	}, [editor, value]);

	return (
		<OnChangePlugin
			ignoreSelectionChange
			onChange={(editorState) => {
				const next = editorState.toJSON() as unknown as EditorState;
				shown.current = next;
				onChange(next);
			}}
		/>
	);
}
