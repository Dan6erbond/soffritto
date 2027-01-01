import { ArrowUp, Paperclip, Square } from "lucide-react";
import {
	type SyntheticEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
} from "#/components/ui/input-group";
import { useAttachments } from "#/hooks/use-attachments";
import type { OfferedModel } from "#/lib/schemas/ai-provider";
import type { UploadedFile } from "#/lib/schemas/file";
import { cn } from "#/lib/utils";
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
	const box = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const { attachments, add, remove, clear, isUploading, uploaded } =
		useAttachments();
	const canSend = text.trim() !== "" && !isSending && !isUploading && !onStop;

	useEffect(() => {
		const page = box.current?.closest("main");
		if (!page) return;
		const fileDrag = (event: DragEvent) =>
			event.dataTransfer?.types.includes("Files");
		const dragOver = (event: DragEvent) => {
			if (!fileDrag(event)) return;
			event.preventDefault();
			setIsDragging(true);
		};
		const dragLeave = (event: DragEvent) => {
			if (
				!(event.relatedTarget instanceof Node) ||
				!page.contains(event.relatedTarget)
			) {
				setIsDragging(false);
			}
		};
		const drop = (event: DragEvent) => {
			setIsDragging(false);
			const files = event.dataTransfer?.files;
			if (!files?.length) return;
			event.preventDefault();
			event.stopPropagation();
			add(files);
		};
		page.addEventListener("dragover", dragOver, true);
		page.addEventListener("dragleave", dragLeave, true);
		page.addEventListener("drop", drop, true);
		return () => {
			page.removeEventListener("dragover", dragOver, true);
			page.removeEventListener("dragleave", dragLeave, true);
			page.removeEventListener("drop", drop, true);
		};
	}, [add]);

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
			ref={box}
			className={cn(
				"bg-background/80 backdrop-blur-sm dark:bg-background/80",
				isDragging && "ring-2 ring-primary",
			)}
			onPasteCapture={(event) => take(event, event.clipboardData)}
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
