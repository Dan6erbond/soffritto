import { describe, expect, test } from "vitest";
import { z } from "zod";
import {
	type EditorState,
	richTextCodec,
	richTextSchema,
	richTextToPlain,
} from "./rich-text";
import {
	markdownRichTextCodec,
	markdownToRichText,
	richTextToMarkdown,
} from "./rich-text-markdown";

const text = (value: string, format = 0) =>
	({ type: "text", text: value, format, version: 1 }) as const;

const nested: EditorState = {
	root: {
		type: "root",
		children: [
			{ type: "heading", tag: "h2", children: [text("Sauce")] },
			{
				type: "list",
				listType: "number",
				children: [
					{ type: "listitem", children: [text("Chop the "), text("leek", 1)] },
					{
						type: "listitem",
						children: [
							{
								type: "list",
								listType: "bullet",
								children: [{ type: "listitem", children: [text("thinly")] }],
							},
						],
					},
				],
			},
			{
				type: "paragraph",
				children: [
					text("Add "),
					{
						type: "custom-beautifulMention",
						trigger: "@",
						value: "Crème fraîche",
						data: { kind: "ingredient", id: "abc" },
					},
					{ type: "linebreak" },
					{
						type: "link",
						url: "https://example.com",
						children: [text("source")],
					},
				],
			},
		],
	},
};

test("text comes back from storage as it was, with what we don't read", () => {
	const stored = z.decode(richTextCodec, nested);
	expect(z.encode(richTextCodec, stored)).toEqual(nested);
});

test("plain text has a line per block and list item, and a mention's name", () => {
	expect(richTextToPlain(z.decode(richTextCodec, nested))).toBe(
		"Sauce\nChop the leek\nthinly\nAdd Crème fraîche\nsource",
	);
});

test("an empty text is stored as no text", () => {
	const empty = z.encode(richTextCodec, undefined);
	expect(z.decode(richTextCodec, empty)).toBeUndefined();
});

describe("damaged text", () => {
	const paragraph = (child: unknown) =>
		JSON.stringify({
			root: {
				type: "root",
				children: [{ type: "paragraph", children: [child] }],
			},
		});

	test.each([
		["not JSON", "{"],
		["something else", '"hello"'],
		[
			"an unknown node",
			paragraph({ type: "iframe", src: "https://example.com" }),
		],
		[
			"a link that runs code",
			paragraph({ type: "link", url: "javascript:alert(1)", children: [] }),
		],
	])("%s is refused, and opens empty", (_, stored) => {
		expect(richTextSchema.safeParse(stored).success).toBe(false);
		expect(richTextToPlain(stored)).toBe("");
		expect(z.encode(richTextCodec, stored)).toEqual(
			z.encode(richTextCodec, undefined),
		);
	});
});

describe("markdown conversion", () => {
	test("turns stored rich text into markdown, keeping entity mentions", () => {
		const stored = z.decode(richTextCodec, nested);
		expect(richTextToMarkdown(stored)).toBe(
			[
				"## Sauce",
				"",
				"1. Chop the **leek**",
				"  - thinly",
				"",
				"Add [Crème fraîche](soffritto://ingredients/abc)\n[source](https://example.com)",
			].join("\n"),
		);
	});

	test("turns markdown with mentions into valid rich text and round-trips via codec", () => {
		const md = [
			"## Prep",
			"",
			"Chop [Onion](soffritto://ingredients/ing1) and *garlic*, skip ~~sugar~~, see [guide](https://example.com).",
			"",
			"> Keep the heat low.",
			"",
			"- Dice the **leek**",
			"  - Rinse well",
			"",
			"1. Heat oil",
			"2. Add aromatics",
		].join("\n");
		const stored = z.decode(markdownRichTextCodec, md);
		expect(richTextSchema.safeParse(stored).success).toBe(true);
		expect(z.encode(markdownRichTextCodec, stored)).toBe(md);
	});

	test("drops unsafe link URLs instead of failing validation", () => {
		const state = markdownToRichText("Click [here](javascript:alert(1)) now.");
		const stored = JSON.stringify(state);
		expect(richTextSchema.safeParse(stored).success).toBe(true);
		expect(richTextToPlain(stored)).toBe("Click here now.");
	});

	test.each([
		"",
		"   ",
		"Chop the **onions",
		"Simmer *gently",
		"Skip ~~sugar",
		"See [the guide](https://example",
		"Add [Garlic](soffritto://ingredients/",
		"#",
		">",
		"- ",
		"1. ",
	])("handles partial streaming markdown safely: %j", (partial) => {
		const stored = JSON.stringify(markdownToRichText(partial));
		expect(richTextSchema.safeParse(stored).success).toBe(true);
	});
});
