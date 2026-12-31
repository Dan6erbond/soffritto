import {
	INSERT_ORDERED_LIST_COMMAND,
	INSERT_UNORDERED_LIST_COMMAND,
	REMOVE_LIST_COMMAND,
} from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
	$createParagraphNode,
	$getSelection,
	FORMAT_TEXT_COMMAND,
	INDENT_CONTENT_COMMAND,
	type LexicalCommand,
	OUTDENT_CONTENT_COMMAND,
	REDO_COMMAND,
	UNDO_COMMAND,
} from "lexical";
import { useBeautifulMentions } from "lexical-beautiful-mentions";
import {
	AtSign,
	Bold,
	Heading2,
	Heading3,
	IndentDecrease,
	IndentIncrease,
	Italic,
	List,
	ListOrdered,
	type LucideIcon,
	Redo2,
	Strikethrough,
	TextQuote,
	Underline,
	Undo2,
} from "lucide-react";
import type { ComponentProps } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { Separator } from "#/components/ui/separator";
import { Toggle } from "#/components/ui/toggle";
import { m } from "#/paraglide/messages";
import { LinkControl } from "./link-control";
import { MENTION_TRIGGER } from "./mention-menu";
import type { EditorSize } from "./theme";
import {
	type Block,
	type TextFormat,
	useToolbarState,
} from "./use-toolbar-state";

type Item<TValue> = {
	value: TValue;
	label: () => string;
	icon: LucideIcon;
	sizes: EditorSize[];
};

const both: EditorSize[] = ["small", "full"];
const full: EditorSize[] = ["full"];

const formats: Item<TextFormat>[] = [
	{ value: "bold", label: m.editor_bold, icon: Bold, sizes: both },
	{ value: "italic", label: m.editor_italic, icon: Italic, sizes: both },
	{
		value: "underline",
		label: m.editor_underline,
		icon: Underline,
		sizes: full,
	},
	{
		value: "strikethrough",
		label: m.editor_strikethrough,
		icon: Strikethrough,
		sizes: full,
	},
];

const blocks: Item<Block>[] = [
	{ value: "h2", label: m.editor_heading, icon: Heading2, sizes: full },
	{ value: "h3", label: m.editor_subheading, icon: Heading3, sizes: full },
	{ value: "quote", label: m.editor_quote, icon: TextQuote, sizes: full },
	{ value: "bullet", label: m.editor_bullet_list, icon: List, sizes: both },
	{
		value: "number",
		label: m.editor_numbered_list,
		icon: ListOrdered,
		sizes: both,
	},
];

function createBlock(block: Block) {
	if (block === "h2" || block === "h3") return $createHeadingNode(block);
	return block === "quote" ? $createQuoteNode() : $createParagraphNode();
}

/** The buttons above an editor. The small size leaves out what a short text rarely needs. */
export function Toolbar({ size }: { size: EditorSize }) {
	const [editor] = useLexicalComposerContext();
	const state = useToolbarState();
	const { openMentionMenu } = useBeautifulMentions();

	function setBlock(block: Block, pressed: boolean) {
		if (block === "bullet" || block === "number") {
			if (!pressed)
				return editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined);
			const command =
				block === "bullet"
					? INSERT_UNORDERED_LIST_COMMAND
					: INSERT_ORDERED_LIST_COMMAND;
			return editor.dispatchCommand(command, undefined);
		}
		editor.update(() => {
			$setBlocksType($getSelection(), () =>
				createBlock(pressed ? block : "paragraph"),
			);
		});
	}

	const command = (type: LexicalCommand<void>) => ({
		onClick: () => editor.dispatchCommand(type, undefined),
	});

	return (
		<div
			role="toolbar"
			aria-label={m.editor_toolbar()}
			className="flex flex-wrap items-center gap-0.5 border-b p-1"
			// Keeps the cursor, and a phone's keyboard, where they are.
			onMouseDown={(event) => {
				if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
			}}
		>
			{formats
				.filter((item) => item.sizes.includes(size))
				.map(({ value, label, icon: Icon }) => (
					<IconTooltip key={value} label={label()}>
						<Toggle
							size="sm"
							pressed={state.formats.includes(value)}
							onPressedChange={() =>
								editor.dispatchCommand(FORMAT_TEXT_COMMAND, value)
							}
						>
							<Icon />
						</Toggle>
					</IconTooltip>
				))}
			<LinkControl url={state.linkUrl} />
			<IconTooltip label={m.editor_mention()}>
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={() => openMentionMenu({ trigger: MENTION_TRIGGER })}
				>
					<AtSign />
				</Button>
			</IconTooltip>
			<Divider />
			{blocks
				.filter((item) => item.sizes.includes(size))
				.map(({ value, label, icon: Icon }) => (
					<IconTooltip key={value} label={label()}>
						<Toggle
							size="sm"
							pressed={state.block === value}
							onPressedChange={(pressed) => setBlock(value, pressed)}
						>
							<Icon />
						</Toggle>
					</IconTooltip>
				))}
			{state.inList && (
				<>
					<ToolbarButton
						label={m.editor_outdent()}
						{...command(OUTDENT_CONTENT_COMMAND)}
					>
						<IndentDecrease />
					</ToolbarButton>
					<ToolbarButton
						label={m.editor_indent()}
						{...command(INDENT_CONTENT_COMMAND)}
					>
						<IndentIncrease />
					</ToolbarButton>
				</>
			)}
			{size === "full" && (
				<>
					<Divider />
					<ToolbarButton
						label={m.editor_undo()}
						disabled={!state.canUndo}
						{...command(UNDO_COMMAND)}
					>
						<Undo2 />
					</ToolbarButton>
					<ToolbarButton
						label={m.editor_redo()}
						disabled={!state.canRedo}
						{...command(REDO_COMMAND)}
					>
						<Redo2 />
					</ToolbarButton>
				</>
			)}
		</div>
	);
}

function Divider() {
	return <Separator orientation="vertical" className="mx-1 h-5 self-center" />;
}

function ToolbarButton({
	label,
	...props
}: ComponentProps<typeof Button> & { label: string }) {
	return (
		<IconTooltip label={label}>
			<Button variant="ghost" size="icon-sm" {...props} />
		</IconTooltip>
	);
}
