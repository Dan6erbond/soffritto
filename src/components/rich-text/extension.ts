import { HistoryExtension } from "@lexical/history";
import {
	$isLinkNode,
	AutoLinkExtension,
	autoLinkEmailMatcher,
	autoLinkUrlMatcher,
	LinkExtension,
	LinkNode,
} from "@lexical/link";
import { $isListItemNode, ListExtension } from "@lexical/list";
import { HeadingNode, RichTextExtension } from "@lexical/rich-text";
import { $findMatchingParent, mergeRegister } from "@lexical/utils";
import {
	$getSelection,
	$isRangeSelection,
	COMMAND_PRIORITY_EDITOR,
	configExtension,
	defineExtension,
	INDENT_CONTENT_COMMAND,
	KEY_TAB_COMMAND,
	type LexicalNode,
	OUTDENT_CONTENT_COMMAND,
	TextNode,
} from "lexical";
import { createBeautifulMentionNode } from "lexical-beautiful-mentions";
import { linkUrlSchema, textFormats } from "#/lib/schemas/rich-text";
import { EditedMention } from "./mention";
import { richTextTheme } from "./theme";

const isLinkUrl = (url: string) => linkUrlSchema.safeParse(url).success;

const allFormats = Object.values(textFormats).reduce<number>(
	(a, b) => a | b,
	0,
);

export function $isInList(node: LexicalNode) {
	return $findMatchingParent(node, $isListItemNode) !== null;
}

/** What every editor of formatted text can do. `EditorState` lists what it can store. */
export const richTextExtension = defineExtension({
	name: "soffritto/rich-text",
	theme: richTextTheme,
	nodes: [...createBeautifulMentionNode(EditedMention)],
	dependencies: [
		RichTextExtension,
		HistoryExtension,
		ListExtension,
		configExtension(LinkExtension, { validateUrl: isLinkUrl }),
		configExtension(AutoLinkExtension, {
			matchers: [autoLinkUrlMatcher, autoLinkEmailMatcher],
		}),
	],
	register: (editor) =>
		mergeRegister(
			// Pasted links can point anywhere, for example to a place on the page they
			// come from. Those would make the whole text impossible to save.
			editor.registerNodeTransform(LinkNode, (link) => {
				if (!$isLinkNode(link) || isLinkUrl(link.getURL())) return;
				for (const child of link.getChildren()) link.insertBefore(child);
				link.remove();
			}),
			// Pasted text can also have formats that the toolbar can't take away again.
			editor.registerNodeTransform(HeadingNode, (heading) => {
				const tag = heading.getTag();
				if (tag === "h1") heading.setTag("h2");
				else if (tag !== "h2" && tag !== "h3") heading.setTag("h3");
			}),
			editor.registerNodeTransform(TextNode, (text) => {
				const format = text.getFormat() & allFormats;
				if (format !== text.getFormat()) text.setFormat(format);
			}),
			// Outside lists, Tab goes to the next field, as everywhere else.
			editor.registerCommand(
				KEY_TAB_COMMAND,
				(event) => {
					const selection = $getSelection();
					if (
						!$isRangeSelection(selection) ||
						!$isInList(selection.anchor.getNode())
					) {
						return false;
					}
					event.preventDefault();
					return editor.dispatchCommand(
						event.shiftKey ? OUTDENT_CONTENT_COMMAND : INDENT_CONTENT_COMMAND,
						undefined,
					);
				},
				COMMAND_PRIORITY_EDITOR,
			),
		),
});
