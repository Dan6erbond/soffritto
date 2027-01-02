import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import {
	$getRoot,
	COMMAND_PRIORITY_HIGH,
	KEY_ARROW_RIGHT_COMMAND,
	KEY_ESCAPE_COMMAND,
	KEY_TAB_COMMAND,
} from "lexical";
import { useCallback, useEffect, useState } from "react";
import { Button } from "#/components/ui/button";
import { m } from "#/paraglide/messages";

/** A suggestion goes away for good once someone types, takes it or presses Escape. */
export function useSuggestion(offered: string | undefined) {
	const [dismissed, setDismissed] = useState<string>();
	const dismiss = useCallback(() => setDismissed(offered), [offered]);
	return {
		suggestion: offered === dismissed ? undefined : offered,
		dismiss,
	};
}

/**
 * Tab or the right arrow takes the suggestion, but only while one stands in the empty box.
 * Without one, both keys do what they always do, so that nobody gets stuck here.
 */
export function SuggestionPlugin({
	suggestion,
	dismiss,
}: ReturnType<typeof useSuggestion>) {
	const [editor] = useLexicalComposerContext();

	const accept = useCallback(() => {
		if (!suggestion) return;
		editor.update(() => {
			$getRoot().selectEnd().insertText(suggestion);
		});
		dismiss();
	}, [editor, suggestion, dismiss]);

	useEffect(() => {
		if (!suggestion) return;
		const onKey = (event: KeyboardEvent) => {
			const { shiftKey, ctrlKey, altKey, metaKey, isComposing } = event;
			if (shiftKey || ctrlKey || altKey || metaKey || isComposing) return false;
			if ($getRoot().getTextContent()) return false;
			event.preventDefault();
			accept();
			return true;
		};
		return mergeRegister(
			editor.registerCommand(KEY_TAB_COMMAND, onKey, COMMAND_PRIORITY_HIGH),
			editor.registerCommand(
				KEY_ARROW_RIGHT_COMMAND,
				onKey,
				COMMAND_PRIORITY_HIGH,
			),
			editor.registerCommand(
				KEY_ESCAPE_COMMAND,
				() => {
					dismiss();
					return true;
				},
				COMMAND_PRIORITY_HIGH,
			),
			editor.registerTextContentListener((text) => {
				if (text) dismiss();
			}),
		);
	}, [editor, suggestion, accept, dismiss]);

	if (!suggestion) return null;
	// A phone has neither of the two keys.
	return (
		<Button
			variant="ghost"
			size="xs"
			className="absolute top-2 right-2 hidden pointer-coarse:inline-flex"
			onClick={() => {
				accept();
				editor.focus();
			}}
		>
			{m.chat_use_suggestion()}
		</Button>
	);
}
