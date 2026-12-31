import { TOGGLE_LINK_COMMAND } from "@lexical/link";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createTextNode, $getSelection, $isRangeSelection } from "lexical";
import { Check, Link, Unlink } from "lucide-react";
import { useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { Toggle } from "#/components/ui/toggle";
import { linkUrlSchema } from "#/lib/schemas/rich-text";
import { m } from "#/paraglide/messages";

/** People leave out the start of an address, so `example.com` becomes `https://example.com`. */
function toUrl(typed: string) {
	const text = typed.trim();
	return /^[a-z]+:/i.test(text) ? text : `https://${text}`;
}

/** Adds, changes or removes the link at the cursor, whose address is `url`. */
export function LinkControl({ url }: { url: string | undefined }) {
	const [editor] = useLexicalComposerContext();
	const [open, setOpen] = useState(false);
	const [typed, setTyped] = useState("");
	const [isInvalid, setInvalid] = useState(false);

	function save() {
		const link = toUrl(typed);
		if (!linkUrlSchema.safeParse(link).success) return setInvalid(true);
		editor.update(() => {
			const selection = $getSelection();
			// Without a selected text, the address is the text.
			if ($isRangeSelection(selection) && selection.isCollapsed() && !url) {
				const text = $createTextNode(typed.trim());
				selection.insertNodes([text]);
				text.select(0);
			}
			editor.dispatchCommand(TOGGLE_LINK_COMMAND, link);
		});
		setOpen(false);
	}

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setTyped(url ?? "");
				setInvalid(false);
				setOpen(next);
			}}
		>
			<IconTooltip label={m.editor_link()}>
				<PopoverTrigger
					render={<Toggle size="sm" pressed={url !== undefined} />}
				>
					<Link />
				</PopoverTrigger>
			</IconTooltip>
			<PopoverContent
				align="start"
				className="flex w-80 max-w-(--available-width) flex-col gap-2 p-2"
				finalFocus={() => editor.getRootElement()}
			>
				<div className="flex items-center gap-1">
					<Input
						aria-label={m.editor_link_address()}
						aria-invalid={isInvalid}
						type="url"
						placeholder="https://"
						value={typed}
						onChange={(event) => {
							setTyped(event.target.value);
							setInvalid(false);
						}}
						onKeyDown={(event) => {
							if (event.key !== "Enter") return;
							// Not the form around the editor.
							event.preventDefault();
							save();
						}}
					/>
					<IconTooltip label={m.editor_link_save()}>
						<Button variant="ghost" size="icon-sm" onClick={save}>
							<Check />
						</Button>
					</IconTooltip>
					{url && (
						<IconTooltip label={m.editor_link_remove()}>
							<Button
								variant="ghost"
								size="icon-sm"
								onClick={() => {
									editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
									setOpen(false);
								}}
							>
								<Unlink />
							</Button>
						</IconTooltip>
					)}
				</div>
				{isInvalid && (
					<p role="alert" className="text-sm text-destructive">
						{m.editor_link_invalid()}
					</p>
				)}
			</PopoverContent>
		</Popover>
	);
}
