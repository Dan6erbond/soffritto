import {
	Children,
	type ComponentProps,
	isValidElement,
	type ReactNode,
} from "react";
import {
	type Components,
	defaultRehypePlugins,
	Streamdown,
	type StreamdownProps,
} from "streamdown";
import { EntityBadge } from "#/components/entities/entity-badge";
import { richTextTheme as theme } from "#/components/rich-text/theme";
import { MENTION_PROTOCOL, parseMentionUrl } from "#/lib/mentions";

type Pluggable = NonNullable<StreamdownProps["rehypePlugins"]>[number];

type Tag<Name extends keyof React.JSX.IntrinsicElements> =
	ComponentProps<Name> & {
		node?: unknown;
	};

/** Text of the AI looks like formatted text everywhere else in the app. */
const components: Components = {
	p: ({ node: _, ...props }: Tag<"p">) => (
		<p {...props} className={theme.paragraph} />
	),
	h1: ({ node: _, ...props }: Tag<"h2">) => (
		<h2 {...props} className={theme.heading.h2} />
	),
	h2: ({ node: _, ...props }: Tag<"h2">) => (
		<h2 {...props} className={theme.heading.h2} />
	),
	h3: ({ node: _, ...props }: Tag<"h3">) => (
		<h3 {...props} className={theme.heading.h3} />
	),
	h4: ({ node: _, ...props }: Tag<"h3">) => (
		<h3 {...props} className={theme.heading.h3} />
	),
	ul: ({ node: _, ...props }: Tag<"ul">) => (
		<ul {...props} className={theme.list.ul} />
	),
	ol: ({ node: _, ...props }: Tag<"ol">) => (
		<ol {...props} className={theme.list.ol} />
	),
	blockquote: ({ node: _, ...props }: Tag<"blockquote">) => (
		<blockquote {...props} className={theme.quote} />
	),
	strong: ({ node: _, ...props }: Tag<"strong">) => (
		<strong {...props} className={theme.text.bold} />
	),
	a: ({ node: _, ...props }: Tag<"a">) => {
		// Streamdown gives this address to a link that is still being written.
		if (props.href === "streamdown:incomplete-link") return props.children;
		if (props.href?.startsWith(`${MENTION_PROTOCOL}:`)) {
			const mention = parseMentionUrl(props.href);
			const name = textIn(props.children);
			return mention ? <EntityBadge {...mention} name={name} /> : name;
		}
		return (
			<a
				{...props}
				target="_blank"
				rel="noopener noreferrer"
				className={theme.link}
			/>
		);
	},
};

const textIn = (children: ReactNode): string =>
	Children.toArray(children)
		.map((child) =>
			isValidElement<{ children?: ReactNode }>(child)
				? textIn(child.props.children)
				: String(child),
		)
		.join("");

/** Streamdown removes the addresses of all links whose protocol it doesn't know. */
function allowMentions() {
	const [sanitize, schema] = defaultRehypePlugins.sanitize as [
		Pluggable,
		{ protocols: { href: string[] } },
	];
	const href = [...schema.protocols.href, MENTION_PROTOCOL];
	const allowing = { ...schema, protocols: { ...schema.protocols, href } };
	return Object.values({
		...defaultRehypePlugins,
		sanitize: [sanitize, allowing],
	}) as Pluggable[];
}
const rehypePlugins = allowMentions();

// The address of a picture could carry what was said in the chat to another server.
const refused = ["img"];

export function Markdown({
	children,
	isWriting,
}: {
	children: string;
	/** Closes what the AI has only begun, such as bold text. */
	isWriting: boolean;
}) {
	return (
		<Streamdown
			mode={isWriting ? "streaming" : "static"}
			components={components}
			rehypePlugins={rehypePlugins}
			disallowedElements={refused}
			controls={false}
			linkSafety={{ enabled: false }}
			className="space-y-0 text-sm wrap-anywhere"
		>
			{children}
		</Streamdown>
	);
}
