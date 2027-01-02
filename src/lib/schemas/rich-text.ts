import { z } from "zod";

// Lexical adds more to each node than we read, such as `version`, and needs it back
// when the text is edited. So these objects keep keys they don't know.

const text = z.looseObject({
	type: z.literal("text"),
	text: z.string(),
	/** The bits of `textFormats`, added up. */
	format: z.number(),
});

const tab = text.extend({ type: z.literal("tab") });

const lineBreak = z.looseObject({ type: z.literal("linebreak") });

/** Something a text refers to. `value` is its name at the time of writing. */
const mention = z.looseObject({
	// What `lexical-beautiful-mentions` calls a mention with a component of our own.
	type: z.literal("custom-beautifulMention"),
	value: z.string(),
	data: z.object({ kind: z.string(), id: z.string() }),
});

// Browsers disagree about spaces in an address, so none are allowed.
export const linkUrlSchema = z
	.url({ protocol: /^(https?|mailto|tel)$/ })
	.regex(/^\S+$/);

const link = z.looseObject({
	type: z.enum(["link", "autolink"]),
	url: linkUrlSchema,
	children: z.array(
		z.discriminatedUnion("type", [text, tab, lineBreak, mention]),
	),
});

const inline = z.discriminatedUnion("type", [
	text,
	tab,
	lineBreak,
	mention,
	link,
]);

const paragraph = z.looseObject({
	type: z.enum(["paragraph", "quote"]),
	children: z.array(inline),
});

const heading = z.looseObject({
	type: z.literal("heading"),
	// The page's title is the only h1. The editor turns pasted levels into these two.
	tag: z.enum(["h2", "h3"]),
	children: z.array(inline),
});

type Inline = z.infer<typeof inline>;

export type RichTextList = {
	type: "list";
	listType: "bullet" | "number" | "check";
	/** The number of the first item. */
	start?: number;
	children: {
		type: "listitem";
		children: (Inline | RichTextList)[];
		[key: string]: unknown;
	}[];
	[key: string]: unknown;
};

const list: z.ZodType<RichTextList> = z.lazy(() =>
	z.looseObject({
		type: z.literal("list"),
		listType: z.enum(["bullet", "number", "check"]),
		start: z.number().optional(),
		children: z.array(
			z.looseObject({
				type: z.literal("listitem"),
				children: z.array(z.union([inline, list])),
			}),
		),
	}),
);

/** What the editor works with. */
export const editorStateSchema = z.object({
	root: z.looseObject({
		type: z.literal("root"),
		children: z.array(z.union([paragraph, heading, list])),
	}),
});

export type EditorState = z.infer<typeof editorStateSchema>;
export type RichTextMention = z.infer<typeof mention>;
export type RichTextBlock = EditorState["root"]["children"][number];
export type RichTextNode = RichTextBlock | Inline;

export const textFormats = {
	bold: 1,
	italic: 2,
	strikethrough: 4,
	underline: 8,
} as const;

// A function, because the editor may change what it gets.
export function emptyRichText(): EditorState {
	return {
		root: {
			type: "root",
			version: 1,
			children: [{ type: "paragraph", version: 1, children: [] }],
		},
	};
}

/** One paragraph without formatting, such as from a paste. */
export function plainToRichText(text: string): EditorState {
	const state = emptyRichText();
	const [paragraph] = state.root.children;
	paragraph.children = [
		{
			type: "text",
			version: 1,
			text,
			format: 0,
			detail: 0,
			mode: "normal",
			style: "",
		},
	];
	return state;
}

/** The stored text as nodes, or `undefined` if it's damaged. */
export function parseRichText(stored: string) {
	try {
		return editorStateSchema.safeParse(JSON.parse(stored)).data;
	} catch {
		return undefined;
	}
}

/**
 * Formatted text as Convex stores it. JSON as text, because Convex allows 16 levels of
 * nesting and nested lists need more.
 */
export const richTextSchema = z
	.string()
	.refine((stored) => parseRichText(stored) !== undefined);

function blockText(node: RichTextNode): string {
	if (node.type === "text" || node.type === "tab") return node.text;
	if (node.type === "linebreak") return "\n";
	if (node.type === "custom-beautifulMention") return node.value;
	const separator = node.type === "list" ? "\n" : "";
	return node.children
		.map((child) =>
			child.type === "listitem"
				? (child.children as RichTextNode[]).map(blockText).join("")
				: blockText(child as RichTextNode),
		)
		.join(separator);
}

function stateToPlain({ root }: EditorState) {
	return root.children.map(blockText).join("\n").trim();
}

/** Stored text without formatting, one line per paragraph or list item, for search and previews. */
export function richTextToPlain(stored: string | undefined) {
	const state = stored === undefined ? undefined : parseRichText(stored);
	return state ? stateToPlain(state) : "";
}

/**
 * Between the editor in a form and what Convex stores. An empty text is stored as no
 * text, and damaged text opens empty.
 */
export const richTextCodec = z.codec(
	editorStateSchema,
	// Not `richTextSchema`, or a form with damaged text couldn't open.
	z.string().optional(),
	{
		decode: (state) =>
			stateToPlain(state) === "" ? undefined : JSON.stringify(state),
		encode: (stored) =>
			(stored === undefined ? undefined : parseRichText(stored)) ??
			emptyRichText(),
	},
);
