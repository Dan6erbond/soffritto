import { $isLinkNode } from "@lexical/link";
import { $isListNode } from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isHeadingNode, $isQuoteNode } from "@lexical/rich-text";
import { $findMatchingParent, mergeRegister } from "@lexical/utils";
import {
	$getSelection,
	$isRangeSelection,
	CAN_REDO_COMMAND,
	CAN_UNDO_COMMAND,
	COMMAND_PRIORITY_LOW,
} from "lexical";
import { useEffect, useState } from "react";
import { textFormats } from "#/lib/schemas/rich-text";
import { typedKeys } from "#/lib/typed-keys";
import { $isInList } from "./extension";

export type TextFormat = keyof typeof textFormats;
export type Block = "paragraph" | "h2" | "h3" | "quote" | "bullet" | "number";

interface SelectionState {
	formats: TextFormat[];
	block: Block;
	inList: boolean;
	/** The address of the link the cursor is in. */
	linkUrl: string | undefined;
}

const nothingSelected: SelectionState = {
	formats: [],
	block: "paragraph",
	inList: false,
	linkUrl: undefined,
};

function $getSelectionState(): SelectionState {
	const selection = $getSelection();
	if (!$isRangeSelection(selection)) return nothingSelected;
	const node = selection.anchor.getNode();
	return {
		formats: typedKeys(textFormats).filter((format) =>
			selection.hasFormat(format),
		),
		block: $getBlock(node),
		inList: $isInList(node),
		linkUrl: $findMatchingParent(node, $isLinkNode)?.getURL(),
	};
}

function $getBlock(node: Parameters<typeof $isInList>[0]): Block {
	const list = $findMatchingParent(node, $isListNode);
	if (list) return list.getListType() === "number" ? "number" : "bullet";
	const block = node.getTopLevelElement();
	if ($isQuoteNode(block)) return "quote";
	if ($isHeadingNode(block)) return block.getTag() === "h2" ? "h2" : "h3";
	return "paragraph";
}

/** What the toolbar's buttons show for the current selection. */
export function useToolbarState() {
	const [editor] = useLexicalComposerContext();
	const [selection, setSelection] = useState(nothingSelected);
	const [canUndo, setCanUndo] = useState(false);
	const [canRedo, setCanRedo] = useState(false);

	useEffect(
		() =>
			mergeRegister(
				editor.registerUpdateListener(({ editorState }) => {
					setSelection(editorState.read($getSelectionState));
				}),
				editor.registerCommand(
					CAN_UNDO_COMMAND,
					(can) => {
						setCanUndo(can);
						return false;
					},
					COMMAND_PRIORITY_LOW,
				),
				editor.registerCommand(
					CAN_REDO_COMMAND,
					(can) => {
						setCanRedo(can);
						return false;
					},
					COMMAND_PRIORITY_LOW,
				),
			),
		[editor],
	);

	return { ...selection, canUndo, canRedo };
}
