import type {
	BlockNode as MdBlock,
	InlineNode as MdInline,
	ListNode as MdList,
} from "@tanstack/markdown";
import { streamingMarkdownExtension } from "@tanstack/markdown/extensions/streaming";
import { parseMarkdown } from "@tanstack/markdown/parser";
import { z } from "zod";
import { mentionLink, parseMentionUrl } from "../mentions";
import { entityKindSchema } from "./entity";
import {
	type EditorState,
	emptyRichText,
	linkUrlSchema,
	parseRichText,
	type RichTextBlock,
	type RichTextList,
	type RichTextNode,
	richTextSchema,
	textFormats,
} from "./rich-text";

type InlineNode = Exclude<RichTextNode, RichTextBlock>;
type LinkChildNode = Exclude<InlineNode, { type: "link" | "autolink" }>;
type ListItemNode = RichTextList["children"][number];

const streamingExtensions = [streamingMarkdownExtension()];

const textNode = (text: string, format = 0): InlineNode => ({
	type: "text",
	version: 1,
	text,
	format,
	detail: 0,
	mode: "normal",
	style: "",
});

const lineBreakNode = (): InlineNode => ({ type: "linebreak", version: 1 });

function pushInlineText(nodes: InlineNode[], text: string, format: number) {
	const lines = text.split("\n");
	lines.forEach((line, index) => {
		if (index > 0) nodes.push(lineBreakNode());
		if (!line) return;
		const previous = nodes.at(-1);
		if (previous?.type === "text" && previous.format === format) {
			previous.text += line;
			return;
		}
		nodes.push(textNode(line, format));
	});
}

function inlineText(nodes: MdInline[]): string {
	return nodes
		.map((node) => {
			if (node.type === "text" || node.type === "inlineCode") return node.value;
			if (node.type === "break") return "\n";
			if ("children" in node) return inlineText(node.children);
			if (node.type === "image") return node.alt;
			return "";
		})
		.join("");
}

function inlineNodesToLexical(nodes: MdInline[], format = 0): InlineNode[] {
	const result: InlineNode[] = [];
	for (const node of nodes) {
		switch (node.type) {
			case "text":
			case "inlineCode":
				pushInlineText(result, node.value, format);
				break;
			case "break":
				result.push(lineBreakNode());
				break;
			case "strong":
				result.push(
					...inlineNodesToLexical(node.children, format | textFormats.bold),
				);
				break;
			case "emphasis":
				result.push(
					...inlineNodesToLexical(node.children, format | textFormats.italic),
				);
				break;
			case "strike":
				result.push(
					...inlineNodesToLexical(
						node.children,
						format | textFormats.strikethrough,
					),
				);
				break;
			case "link": {
				const mention = parseMentionUrl(node.href);
				if (mention) {
					result.push({
						type: "custom-beautifulMention",
						version: 1,
						trigger: "@",
						value: inlineText(node.children),
						data: mention,
					});
					break;
				}
				const url = linkUrlSchema.safeParse(node.href).data;
				const children = inlineNodesToLexical(node.children, format);
				if (url) {
					result.push({
						type: "link",
						version: 1,
						url,
						children: children.filter(
							(child): child is LinkChildNode =>
								child.type !== "link" && child.type !== "autolink",
						),
					});
				} else {
					result.push(...children);
				}
				break;
			}
			case "image":
				if (node.alt) pushInlineText(result, node.alt, format);
				break;
			case "inlineComponent":
				result.push(...inlineNodesToLexical(node.children, format));
				break;
			case "inlineHtml":
				pushInlineText(result, node.value, format);
				break;
			case "footnoteReference":
				pushInlineText(result, `[${node.number}]`, format);
				break;
		}
	}
	return result;
}

function blocksToInline(blocks: MdBlock[]): InlineNode[] {
	const result: InlineNode[] = [];
	for (const block of blocks) {
		if (result.length > 0) result.push(lineBreakNode());
		if (block.type === "paragraph" || block.type === "heading") {
			result.push(...inlineNodesToLexical(block.children));
		} else if (block.type === "blockquote") {
			result.push(...blocksToInline(block.children));
		} else if (block.type === "code" || block.type === "html") {
			pushInlineText(result, block.value, 0);
		}
	}
	return result;
}

function listNodeToLexical(list: MdList): RichTextList {
	const listType: RichTextList["listType"] = list.ordered
		? "number"
		: list.items.some((item) => item.checked !== undefined)
			? "check"
			: "bullet";
	const children: ListItemNode[] = [];
	let value = 1;

	for (const item of list.items) {
		const inlineBlocks = item.children.filter((child) => child.type !== "list");
		const nestedLists = item.children.filter(
			(child): child is MdList => child.type === "list",
		);
		children.push({
			type: "listitem",
			version: 1,
			value,
			...(listType === "check" ? { checked: Boolean(item.checked) } : {}),
			children: blocksToInline(inlineBlocks),
		});
		value += 1;
		for (const nested of nestedLists) {
			children.push({
				type: "listitem",
				version: 1,
				value,
				children: [listNodeToLexical(nested)],
			});
			value += 1;
		}
	}

	return {
		type: "list",
		version: 1,
		listType,
		start: listType === "number" ? (list.start ?? 1) : 1,
		tag: listType === "number" ? "ol" : "ul",
		children,
	};
}

/** Converts Markdown into Lexical `EditorState` using `@tanstack/markdown` and only the nodes Soffritto supports. */
export function markdownToRichText(markdown: string): EditorState {
	const trimmed = markdown.replaceAll("\r\n", "\n").trim();
	if (!trimmed) return emptyRichText();

	const { children } = parseMarkdown(trimmed, {
		extensions: streamingExtensions,
		urlTransform: (url, kind, defaultUrl) =>
			kind === "link" && parseMentionUrl(url) ? url : defaultUrl,
	});
	const blocks: RichTextBlock[] = [];
	for (const block of children) {
		switch (block.type) {
			case "heading":
				blocks.push({
					type: "heading",
					version: 1,
					tag: block.depth <= 2 ? "h2" : "h3",
					children: inlineNodesToLexical(block.children),
				});
				break;
			case "blockquote":
				blocks.push({
					type: "quote",
					version: 1,
					children: blocksToInline(block.children),
				});
				break;
			case "list":
				blocks.push(listNodeToLexical(block));
				break;
			case "paragraph":
				blocks.push({
					type: "paragraph",
					version: 1,
					children: inlineNodesToLexical(block.children),
				});
				break;
			case "code":
			case "html": {
				const inline: InlineNode[] = [];
				pushInlineText(inline, block.value, 0);
				if (inline.length > 0) {
					blocks.push({ type: "paragraph", version: 1, children: inline });
				}
				break;
			}
			default:
				break;
		}
	}

	return blocks.length > 0
		? { root: { type: "root", version: 1, children: blocks } }
		: emptyRichText();
}

function inlineToMarkdown(nodes: RichTextNode[]): string {
	return nodes
		.map((node) => {
			if (node.type === "linebreak") return "\n";
			if (node.type === "tab") return "\t";
			if (node.type === "custom-beautifulMention") {
				const kind = entityKindSchema.safeParse(node.data.kind).data;
				return kind
					? mentionLink({ kind, id: node.data.id, name: node.value })
					: node.value;
			}
			if (node.type === "link") {
				return `[${inlineToMarkdown(node.children)}](${node.url})`;
			}
			if (node.type === "text") {
				let text = node.text;
				if (!text) return "";
				if (node.format & textFormats.bold) text = `**${text}**`;
				if (node.format & textFormats.italic) text = `*${text}*`;
				if (node.format & textFormats.strikethrough) text = `~~${text}~~`;
				return text;
			}
			return "";
		})
		.join("");
}

function listToMarkdown(list: RichTextList, depth = 0): string {
	const indent = "  ".repeat(depth);
	let number = list.start ?? 1;
	const lines: string[] = [];

	for (const item of list.children) {
		const inlineChildren = item.children.filter(
			(child): child is InlineNode => child.type !== "list",
		);
		const nestedLists = item.children.filter(
			(child): child is RichTextList => child.type === "list",
		);
		if (inlineChildren.length > 0 || nestedLists.length === 0) {
			const prefix =
				list.listType === "number"
					? `${number++}. `
					: list.listType === "check"
						? `- [${item.checked ? "x" : " "}] `
						: "- ";
			lines.push(`${indent}${prefix}${inlineToMarkdown(inlineChildren)}`);
		}
		for (const nested of nestedLists) {
			lines.push(listToMarkdown(nested, depth + 1));
		}
	}

	return lines.join("\n");
}

function blockToMarkdown(block: RichTextBlock): string {
	if (block.type === "heading") {
		const hashes = block.tag === "h3" ? "###" : "##";
		return `${hashes} ${inlineToMarkdown(block.children)}`;
	}
	if (block.type === "quote") {
		return inlineToMarkdown(block.children)
			.split("\n")
			.map((line) => `> ${line}`)
			.join("\n");
	}
	if (block.type === "list") {
		return listToMarkdown(block);
	}
	return inlineToMarkdown(block.children);
}

/** Stored rich text as Markdown, for AI tools and prompts. */
export function richTextToMarkdown(stored: string | undefined): string {
	const state = stored === undefined ? undefined : parseRichText(stored);
	if (!state) return "";
	return state.root.children.map(blockToMarkdown).join("\n\n").trim();
}

const MARKDOWN_DESCRIPTION =
	"Markdown (##/### headings, **bold**, *italic*, ~~strike~~, lists, > quotes, links, and [Name](soffritto://ingredients/<id>) or [Name](soffritto://recipes/<id>) mentions)";

/**
 * Reusable codec between Markdown (for AI tools) and stored Lexical rich text JSON.
 * Decode converts Markdown into stored JSON; encode turns stored JSON back into Markdown.
 */
export const markdownRichTextCodec = z
	.codec(
		z.string().trim().min(1).max(10_000).describe(MARKDOWN_DESCRIPTION),
		richTextSchema,
		{
			decode: (markdown) => JSON.stringify(markdownToRichText(markdown)),
			encode: (stored) => richTextToMarkdown(stored),
		},
	)
	.describe(MARKDOWN_DESCRIPTION);
