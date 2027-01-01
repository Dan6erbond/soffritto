import { ArrowUp, Paperclip, Square } from "lucide-react";
import { type SyntheticEvent, useCallback, useRef, useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
} from "#/components/ui/input-group";
import { useAttachments } from "#/hooks/use-attachments";
import type { OfferedModel } from "#/lib/schemas/ai-provider";
import type { UploadedFile } from "#/lib/schemas/file";
import { m } from "#/paraglide/messages";
import { Attachments } from "./attachments";
import { MessageEditor, type MessageEditorHandle } from "./message-editor";
import { ModelMenu } from "./model-menu";

interface MessageBoxProps {
	model: OfferedModel;
	onModelChange: (model: OfferedModel) => void;
	/** Fails if the message couldn't be sent, and then its text stays. */
	onSend: (text: string, files: UploadedFile[]) => Promise<unknown>;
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
	const picker = useRef<HTMLInputElement>(null);
	const { attachments, add, remove, clear, isUploading, uploaded } =
		useAttachments();
	const canSend = text.trim() !== "" && !isSending && !isUploading && !onStop;

	/** Takes files that are pasted or dropped, and leaves text to the editor. */
	function take(event: SyntheticEvent, { files }: DataTransfer) {
		if (files.length === 0) return;
		event.preventDefault();
		event.stopPropagation();
		add(files);
	}

	const send = useCallback(async () => {
		if (!canSend) return;
		try {
			await onSend(text, uploaded);
		} catch {
			// `useSave` has said why.
			return;
		}
		editor.current?.clear();
		clear();
	}, [canSend, onSend, text, uploaded, clear]);

	return (
		<InputGroup
			className="bg-background/80 backdrop-blur-sm dark:bg-background/80"
			onPasteCapture={(event) => take(event, event.clipboardData)}
			onDragOver={(event) => event.preventDefault()}
			onDropCapture={(event) => take(event, event.dataTransfer)}
		>
			{attachments.length > 0 && (
				<InputGroupAddon align="block-start">
					<Attachments
						attachments={attachments}
						readable={model.readable}
						onRemove={remove}
					/>
				</InputGroupAddon>
			)}
			<MessageEditor
				ref={editor}
				onChange={setText}
				onSend={send}
				suggestion={suggestion}
			/>
			<InputGroupAddon align="block-end" className="justify-between">
				<div className="flex min-w-0 items-center gap-1">
					{model.readable.length > 0 && (
						<>
							<input
								ref={picker}
								type="file"
								multiple
								hidden
								accept={model.readable.join()}
								onChange={({ target }) => {
									add(target.files ?? []);
									// The same file can be picked again after its removal.
									target.value = "";
								}}
							/>
							<IconTooltip label={m.chat_file_add()}>
								<InputGroupButton
									size="icon-sm"
									onClick={() => picker.current?.click()}
								>
									<Paperclip />
								</InputGroupButton>
							</IconTooltip>
						</>
					)}
					<ModelMenu value={model} onChange={onModelChange} />
				</div>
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
