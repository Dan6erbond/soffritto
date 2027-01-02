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

/** Parses bold, italic, strikethrough, links and soffritto:// mentions into Lexical inline nodes. */
function parseInline(source: string, format = 0): InlineNode[] {
	const nodes: InlineNode[] = [];
	const pushText = (value: string, bits: number) => {
		if (!value) return;
		const previous = nodes.at(-1);
		if (previous?.type === "text" && previous.format === bits) {
			previous.text += value;
			return;
		}
		nodes.push(textNode(value, bits));
	};

	const pattern =
		/\[((?:\\.|[^\]\\\n])+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)|\*\*([^*\n]+)\*\*|__([^_\n]+)__|~~([^~\n]+)~~|\*([^*\n]+)\*|_([^_\n]+)_/g;
	let cursor = 0;
	for (const match of source.matchAll(pattern)) {
		const index = match.index ?? 0;
		if (index > cursor) pushText(source.slice(cursor, index), format);
		const [, linkLabel, linkUrl, boldStar, boldUnder, strike, itStar, itUnder] =
			match;
		if (linkLabel !== undefined && linkUrl !== undefined) {
			const mention = parseMentionUrl(linkUrl);
			if (mention) {
				nodes.push({
					type: "custom-beautifulMention",
					version: 1,
					trigger: "@",
					value: linkLabel.replace(/\\(.)/g, "$1"),
					data: mention,
				});
			} else {
				const parsedUrl = linkUrlSchema.safeParse(linkUrl).data;
				if (parsedUrl) {
					nodes.push({
						type: "link",
						version: 1,
						url: parsedUrl,
						children: parseInline(linkLabel, format).filter(
							(
								child,
							): child is Exclude<InlineNode, { type: "link" | "autolink" }> =>
								child.type !== "link" && child.type !== "autolink",
						),
					});
				} else {
					pushText(linkLabel, format);
				}
			}
		} else if (boldStar !== undefined || boldUnder !== undefined) {
			nodes.push(
				...parseInline(boldStar ?? boldUnder, format | textFormats.bold),
			);
		} else if (strike !== undefined) {
			nodes.push(...parseInline(strike, format | textFormats.strikethrough));
		} else if (itStar !== undefined || itUnder !== undefined) {
			nodes.push(
				...parseInline(itStar ?? itUnder, format | textFormats.italic),
			);
		}
		cursor = index + match[0].length;
	}
	if (cursor < source.length) pushText(source.slice(cursor), format);
	return nodes;
}

function parseLinesToInline(lines: string[]): InlineNode[] {
	const result: InlineNode[] = [];
	lines.forEach((line, index) => {
		if (index > 0) result.push(lineBreakNode());
		result.push(...parseInline(line));
	});
	return result;
}

interface ParsedListLine {
	indent: number;
	listType: RichTextList["listType"];
	checked?: boolean;
	start?: number;
	content: string;
}

const LIST_LINE =
	/^([ \t]*)(?:[-*+]\s+\[([ xX])\]\s+|([-*+])\s+|(\d+)\.\s+)(.*)$/;

function parseListLine(line: string): ParsedListLine | undefined {
	const match = LIST_LINE.exec(line);
	if (!match) return undefined;
	const [, rawIndent, checkMark, bullet, ordered, content] = match;
	const indent = rawIndent.replaceAll("\t", "  ").length;
	if (checkMark !== undefined) {
		return {
			indent,
			listType: "check",
			checked: checkMark.toLowerCase() === "x",
			content,
		};
	}
	if (bullet !== undefined) {
		return { indent, listType: "bullet", content };
	}
	return {
		indent,
		listType: "number",
		start: Number(ordered),
		content,
	};
}

function buildList(
	items: ParsedListLine[],
	index: number,
	baseIndent: number,
): { node: RichTextList; next: number } {
	const first = items[index];
	const listType = first.listType;
	const children: ListItemNode[] = [];
	let current = index;
	let value = 1;

	while (current < items.length) {
		const item = items[current];
		if (item.indent < baseIndent) break;
		if (item.indent > baseIndent) {
			const nested = buildList(items, current, item.indent);
			children.push({
				type: "listitem",
				version: 1,
				value,
				children: [nested.node],
			});
			value += 1;
			current = nested.next;
			continue;
		}
		if (item.listType !== listType) break;
		const listItem: ListItemNode = {
			type: "listitem",
			version: 1,
			value,
			...(listType === "check" ? { checked: item.checked } : {}),
			children: parseInline(item.content),
		};
		children.push(listItem);
		value += 1;
		current += 1;
	}

	return {
		node: {
			type: "list",
			version: 1,
			listType,
			start: listType === "number" ? (first.start ?? 1) : 1,
			tag: listType === "number" ? "ol" : "ul",
			children,
		},
		next: current,
	};
}

/** Converts Markdown into Lexical `EditorState` using only the nodes Soffritto supports. */
export function markdownToRichText(markdown: string): EditorState {
	const trimmed = markdown.replaceAll("\r\n", "\n").trim();
	if (!trimmed) return emptyRichText();

	const lines = trimmed.split("\n");
	const blocks: RichTextBlock[] = [];
	let i = 0;

	while (i < lines.length) {
		const line = lines[i];
		if (!line.trim()) {
			i += 1;
			continue;
		}

		const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line.trim());
		if (headingMatch) {
			const level = headingMatch[1].length;
			blocks.push({
				type: "heading",
				version: 1,
				tag: level <= 2 ? "h2" : "h3",
				children: parseInline(headingMatch[2].trim()),
			});
			i += 1;
			continue;
		}

		if (/^>\s?/.test(line.trim())) {
			const quoteLines: string[] = [];
			while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
				quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
				i += 1;
			}
			blocks.push({
				type: "quote",
				version: 1,
				children: parseLinesToInline(quoteLines),
			});
			continue;
		}

		const firstList = parseListLine(line);
		if (firstList) {
			const listLines: ParsedListLine[] = [];
			while (i < lines.length) {
				const parsed = parseListLine(lines[i]);
				if (!parsed) break;
				listLines.push(parsed);
				i += 1;
			}
			let cursor = 0;
			while (cursor < listLines.length) {
				const built = buildList(listLines, cursor, listLines[cursor].indent);
				blocks.push(built.node);
				cursor = built.next;
			}
			continue;
		}

		const paragraphLines: string[] = [];
		while (
			i < lines.length &&
			lines[i].trim() !== "" &&
			!/^(#{1,6})\s+/.test(lines[i].trim()) &&
			!/^>\s?/.test(lines[i].trim()) &&
			!parseListLine(lines[i])
		) {
			paragraphLines.push(lines[i]);
			i += 1;
		}
		blocks.push({
			type: "paragraph",
			version: 1,
			children: parseLinesToInline(paragraphLines),
		});
	}

	if (blocks.length === 0) return emptyRichText();
	return { root: { type: "root", version: 1, children: blocks } };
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
