import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { defineExtension, HISTORY_MERGE_TAG } from "lexical";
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
}

/** Use `RichTextField` in a form. It loads this only when someone edits. */
export default function Editor({
	value,
	onChange,
	size,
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
			<ValueSync value={value} onChange={onChange} />
		</LexicalExtensionComposer>
	);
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
