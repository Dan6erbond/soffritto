import { marked, type Token, type Tokens } from "marked";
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

function inlineTokens(tokens: Token[] = [], format = 0): InlineNode[] {
	const nodes: InlineNode[] = [];
	for (const token of tokens) {
		switch (token.type) {
			case "strong":
				nodes.push(
					...inlineTokens(
						(token as Tokens.Strong).tokens,
						format | textFormats.bold,
					),
				);
				break;
			case "em":
				nodes.push(
					...inlineTokens(
						(token as Tokens.Em).tokens,
						format | textFormats.italic,
					),
				);
				break;
			case "del":
				nodes.push(
					...inlineTokens(
						(token as Tokens.Del).tokens,
						format | textFormats.strikethrough,
					),
				);
				break;
			case "br":
				nodes.push(lineBreakNode());
				break;
			case "escape":
			case "codespan":
				pushInlineText(nodes, (token as Tokens.Codespan).text, format);
				break;
			case "link": {
				const link = token as Tokens.Link;
				const mention = parseMentionUrl(link.href);
				if (mention) {
					nodes.push({
						type: "custom-beautifulMention",
						version: 1,
						trigger: "@",
						value: link.text,
						data: mention,
					});
					break;
				}
				const url = linkUrlSchema.safeParse(link.href).data;
				const children = inlineTokens(link.tokens, format);
				if (url) {
					nodes.push({
						type: "link",
						version: 1,
						url,
						children: children.filter(
							(child): child is LinkChildNode =>
								child.type !== "link" && child.type !== "autolink",
						),
					});
				} else {
					nodes.push(...children);
				}
				break;
			}
			case "text": {
				const textToken = token as Tokens.Text;
				if (textToken.tokens?.length) {
					nodes.push(...inlineTokens(textToken.tokens, format));
				} else {
					pushInlineText(nodes, textToken.text, format);
				}
				break;
			}
			default:
				if ("text" in token && typeof token.text === "string" && token.text) {
					pushInlineText(nodes, token.text, format);
				} else if (token.raw) {
					pushInlineText(nodes, token.raw, format);
				}
		}
	}
	return nodes;
}

function listTokenToLexical(token: Tokens.List): RichTextList {
	const listType: RichTextList["listType"] = token.ordered
		? "number"
		: token.items.some((item) => item.task)
			? "check"
			: "bullet";
	const children: ListItemNode[] = [];
	let value = 1;

	for (const item of token.items) {
		const inlineChildren: InlineNode[] = [];
		const nestedLists: RichTextList[] = [];
		for (const child of item.tokens) {
			if (child.type === "list") {
				nestedLists.push(listTokenToLexical(child as Tokens.List));
			} else if (child.type === "paragraph" || child.type === "text") {
				if (inlineChildren.length > 0) inlineChildren.push(lineBreakNode());
				inlineChildren.push(
					...inlineTokens((child as Tokens.Paragraph).tokens),
				);
			} else if (child.type !== "space") {
				if (inlineChildren.length > 0) inlineChildren.push(lineBreakNode());
				pushInlineText(inlineChildren, child.raw.trim(), 0);
			}
		}
		children.push({
			type: "listitem",
			version: 1,
			value,
			...(listType === "check" ? { checked: Boolean(item.checked) } : {}),
			children: inlineChildren,
		});
		value += 1;
		for (const nested of nestedLists) {
			children.push({
				type: "listitem",
				version: 1,
				value,
				children: [nested],
			});
			value += 1;
		}
	}

	return {
		type: "list",
		version: 1,
		listType,
		start: listType === "number" ? Number(token.start || 1) : 1,
		tag: listType === "number" ? "ol" : "ul",
		children,
	};
}

function quoteChildren(tokens: Token[]): InlineNode[] {
	const nodes: InlineNode[] = [];
	for (const token of tokens) {
		if (token.type === "space") continue;
		if (nodes.length > 0) nodes.push(lineBreakNode());
		if ("tokens" in token && Array.isArray(token.tokens)) {
			nodes.push(...inlineTokens(token.tokens));
		} else {
			pushInlineText(nodes, token.raw.trim(), 0);
		}
	}
	return nodes;
}

/** Converts Markdown into Lexical `EditorState` using `marked.lexer` and only the nodes Soffritto supports. */
export function markdownToRichText(markdown: string): EditorState {
	const trimmed = markdown.replaceAll("\r\n", "\n").trim();
	if (!trimmed) return emptyRichText();

	const blocks: RichTextBlock[] = [];
	for (const token of marked.lexer(trimmed, { gfm: true })) {
		switch (token.type) {
			case "space":
				break;
			case "heading": {
				const heading = token as Tokens.Heading;
				blocks.push({
					type: "heading",
					version: 1,
					tag: heading.depth <= 2 ? "h2" : "h3",
					children: inlineTokens(heading.tokens),
				});
				break;
			}
			case "blockquote":
				blocks.push({
					type: "quote",
					version: 1,
					children: quoteChildren((token as Tokens.Blockquote).tokens),
				});
				break;
			case "list":
				blocks.push(listTokenToLexical(token as Tokens.List));
				break;
			case "paragraph":
				blocks.push({
					type: "paragraph",
					version: 1,
					children: inlineTokens((token as Tokens.Paragraph).tokens),
				});
				break;
			default: {
				const text =
					"text" in token && typeof token.text === "string"
						? token.text
						: token.raw.trim();
				if (text) {
					const children: InlineNode[] = [];
					pushInlineText(children, text, 0);
					blocks.push({ type: "paragraph", version: 1, children });
				}
			}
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
