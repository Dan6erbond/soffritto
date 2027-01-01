import { ArrowUp, Square } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
} from "#/components/ui/input-group";
import type { OfferedModel } from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";
import { MessageEditor, type MessageEditorHandle } from "./message-editor";
import { ModelMenu } from "./model-menu";

interface MessageBoxProps {
	model: OfferedModel;
	onModelChange: (model: OfferedModel) => void;
	/** Fails if the message couldn't be sent, and then its text stays. */
	onSend: (text: string) => Promise<unknown>;
	isSending: boolean;
	/** Only while an answer is being written. */
	onStop?: () => void;
	suggestion?: string;
}

export function MessageBox({
	model,
	onModelChange,
	onSend,
	isSending,
	onStop,
	suggestion,
}: MessageBoxProps) {
	const editor = useRef<MessageEditorHandle>(null);
	const [text, setText] = useState("");
	const canSend = text.trim() !== "" && !isSending && !onStop;

	const send = useCallback(async () => {
		if (!canSend) return;
		try {
			await onSend(text);
		} catch {
			// `useSave` has said why.
			return;
		}
		editor.current?.clear();
	}, [canSend, onSend, text]);

	return (
		<InputGroup className="bg-background/80 backdrop-blur-sm dark:bg-background/80">
			<MessageEditor
				ref={editor}
				onChange={setText}
				onSend={send}
				suggestion={suggestion}
			/>
			<InputGroupAddon align="block-end" className="justify-between">
				<ModelMenu value={model} onChange={onModelChange} />
				{onStop ? (
					<IconTooltip label={m.chat_stop()}>
						<InputGroupButton size="icon-sm" variant="default" onClick={onStop}>
							<Square className="fill-current" />
						</InputGroupButton>
					</IconTooltip>
				) : (
					<IconTooltip label={m.chat_send()}>
						<InputGroupButton
							size="icon-sm"
							variant="default"
							disabled={!canSend}
							// Without it, the whole box would look disabled.
							focusableWhenDisabled
							className="aria-disabled:opacity-50"
							onClick={send}
						>
							<ArrowUp />
						</InputGroupButton>
					</IconTooltip>
				)}
			</InputGroupAddon>
		</InputGroup>
	);
}
