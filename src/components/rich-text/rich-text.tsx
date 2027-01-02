import { cn } from "cn";
import { type ComponentProps, Fragment, type ReactNode } from "react";
import {
	parseRichText,
	type RichTextNode,
	textFormats,
} from "#/lib/schemas/rich-text";
import { m } from "#/paraglide/messages";
import { Mention } from "./mention";
import { richTextTheme as theme } from "./theme";

interface RichTextProps extends Omit<ComponentProps<"div">, "children"> {
	/** Formatted text as it's stored. */
	text: string | undefined;
}

/** Shows formatted text. Works on the server, and doesn't load the editor. */
export function RichText({ text, className, ...props }: RichTextProps) {
	if (text === undefined) return null;
	const state = parseRichText(text);
	return (
		<div className={cn("text-sm wrap-anywhere", className)} {...props}>
			{state ? (
				<RichTextNodes nodes={state.root.children} />
			) : (
				// Such as in an old version, from before the editor learned something else.
				<p className="text-muted-foreground">{m.rich_text_damaged()}</p>
			)}
		</div>
	);
}

export function RichTextNodes({ nodes }: { nodes: RichTextNode[] }): ReactNode {
	return nodes.map((node, index) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: the nodes have no ids, and never change places.
		<Fragment key={index}>
			<Node node={node} />
		</Fragment>
	));
}

function Node({ node }: { node: RichTextNode }) {
	switch (node.type) {
		case "text":
		case "tab":
			return <Text text={node.text} format={node.format} />;
		case "linebreak":
			return <br />;
		case "custom-beautifulMention":
			return <Mention value={node.value} data={node.data} />;
		case "link":
		case "autolink":
			return (
				<a
					href={node.url}
					target="_blank"
					rel="noopener noreferrer"
					className={theme.link}
				>
					<RichTextNodes nodes={node.children} />
				</a>
			);
		case "paragraph":
			return (
				<p className={theme.paragraph}>
					{node.children.length > 0 ? (
						<RichTextNodes nodes={node.children} />
					) : (
						<br />
					)}
				</p>
			);
		case "quote":
			return (
				<blockquote className={theme.quote}>
					<RichTextNodes nodes={node.children} />
				</blockquote>
			);
		case "heading": {
			const Heading = node.tag;
			return (
				<Heading className={theme.heading[Heading]}>
					<RichTextNodes nodes={node.children} />
				</Heading>
			);
		}
		case "list": {
			const isNumbered = node.listType === "number";
			const List = isNumbered ? "ol" : "ul";
			return (
				<List
					className={theme.list[List]}
					{...(isNumbered && { start: node.start })}
				>
					{node.children.map((item, index) => (
						<li
							// biome-ignore lint/suspicious/noArrayIndexKey: as above.
							key={index}
							className={cn(
								item.children[0]?.type === "list" && theme.list.nested.listitem,
							)}
						>
							<RichTextNodes nodes={item.children} />
						</li>
					))}
				</List>
			);
		}
	}
}

function Text({ text, format }: { text: string; format: number }) {
	const has = (name: keyof typeof textFormats) =>
		(format & textFormats[name]) !== 0;
	if (format === 0) return text;

	let content: ReactNode = text;
	if (has("strikethrough")) content = <s>{content}</s>;
	if (has("underline")) content = <u>{content}</u>;
	if (has("italic")) content = <em>{content}</em>;
	if (has("bold")) {
		content = <strong className={theme.text.bold}>{content}</strong>;
	}
	return content;
}
