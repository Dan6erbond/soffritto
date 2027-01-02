import { HistoryExtension } from "@lexical/history";
import { PlainTextExtension } from "@lexical/plain-text";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import {
	$createParagraphNode,
	$getRoot,
	CLEAR_HISTORY_COMMAND,
	COMMAND_PRIORITY_HIGH,
	defineExtension,
	KEY_ENTER_COMMAND,
} from "lexical";
import { type Ref, useEffect, useImperativeHandle } from "react";
import { m } from "#/paraglide/messages";
import { SuggestionPlugin, useSuggestion } from "./suggestion-plugin";

export type MessageEditorHandle = { clear: () => void };

interface MessageEditorProps {
	ref: Ref<MessageEditorHandle>;
	onChange: (text: string) => void;
	onSend: () => void;
	/** What could be written next. Shows in the empty box. */
	suggestion?: string;
}

const extension = defineExtension({
	name: "soffritto/message",
	dependencies: [PlainTextExtension, HistoryExtension],
});

/** On a phone, Enter starts a new line, because there's no Shift to hold with it. */
const hasKeyboard = () => matchMedia("(pointer: fine)").matches;

/** The text of a message. Grows up to 8 lines, and scrolls from there on. */
export function MessageEditor(props: MessageEditorProps) {
	const suggested = useSuggestion(props.suggestion);
	const { suggestion } = suggested;
	const placeholder = suggestion ?? m.chat_placeholder();
	return (
		<LexicalExtensionComposer extension={extension} contentEditable={null}>
			<div className="relative w-full">
				<ContentEditable
					data-slot="input-group-control"
					aria-label={m.chat_message()}
					aria-placeholder={
						suggestion ? m.chat_suggestion({ text: suggestion }) : placeholder
					}
					placeholder={
						<div className="pointer-events-none absolute inset-x-3 top-3 truncate text-base text-muted-foreground md:text-sm">
							{placeholder}
						</div>
					}
					className="max-h-[calc(8lh+--spacing(4))] min-h-[calc(1lh+--spacing(4))] w-full overflow-y-auto px-3 pt-3 pb-1 text-base wrap-anywhere whitespace-pre-wrap outline-none md:text-sm"
				/>
				<SuggestionPlugin {...suggested} />
			</div>
			<Controls {...props} />
		</LexicalExtensionComposer>
	);
}

function Controls({ ref, onChange, onSend }: MessageEditorProps) {
	const [editor] = useLexicalComposerContext();

	useImperativeHandle(ref, () => ({
		clear: () => {
			editor.update(() => {
				$getRoot().clear().append($createParagraphNode()).selectEnd();
			});
			editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
		},
	}));

	useEffect(
		() => editor.registerTextContentListener(onChange),
		[editor, onChange],
	);
	useEffect(
		() =>
			editor.registerCommand(
				KEY_ENTER_COMMAND,
				(event) => {
					if (!event || event.shiftKey || event.isComposing) return false;
					if (!hasKeyboard()) return false;
					event.preventDefault();
					onSend();
					return true;
				},
				COMMAND_PRIORITY_HIGH,
			),
		[editor, onSend],
	);
	return null;
}
