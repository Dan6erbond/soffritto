/** Classes for formatted text, shared by the editor and `RichText`, so both look the same. */
export const richTextTheme = {
	paragraph: "mb-2 last:mb-0",
	heading: {
		h2: "mt-4 mb-2 text-xl font-semibold tracking-tight first:mt-0 last:mb-0",
		h3: "mt-3 mb-2 text-lg font-semibold tracking-tight first:mt-0 last:mb-0",
	},
	quote:
		"my-3 border-s-2 ps-4 text-muted-foreground italic first:mt-0 last:mb-0",
	list: {
		ul: "mb-2 list-disc ps-6 last:mb-0",
		ol: "mb-2 list-decimal ps-6 last:mb-0",
		nested: { listitem: "list-none" },
	},
	link: "text-primary underline underline-offset-2",
	text: {
		bold: "font-semibold",
		italic: "italic",
		strikethrough: "line-through",
		underline: "underline",
		underlineStrikethrough: "[text-decoration:underline_line-through]",
	},
};

/** The part of the editor that holds the text. Also used while the editor loads. */
export const editorArea = {
	small: "min-h-16 px-3 py-2 text-base wrap-anywhere outline-none md:text-sm",
	full: "min-h-40 px-3 py-2 text-base wrap-anywhere outline-none md:text-sm",
};

export type EditorSize = keyof typeof editorArea;
