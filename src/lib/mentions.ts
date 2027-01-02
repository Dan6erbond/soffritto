import { type EntityKind, entityKindSchema } from "./schemas/entity";

/** A record that a message names, stored as a Markdown link such as `[Garlic](soffritto://ingredients/…)`. */
export type Mention = {
	kind: EntityKind;
	/** From a text, so it can be any text. */
	id: string;
	/** The name at the time of writing. */
	name: string;
};

export const MENTION_PROTOCOL = "soffritto";

/** What stands for each kind in the address of a mention. */
export const mentionPaths: Record<EntityKind, string> = {
	ingredient: "ingredients",
	recipe: "recipes",
};

export const mentionLink = ({ kind, id, name }: Mention) =>
	`[${name.replace(/[[\]\\]/g, "\\$&")}](${MENTION_PROTOCOL}://${mentionPaths[kind]}/${id})`;

const kindOfPath = (path: string) =>
	entityKindSchema.options.find((kind) => mentionPaths[kind] === path);

/** Undefined for a kind that we don't know. */
export function parseMentionUrl(
	url: string,
): Omit<Mention, "name"> | undefined {
	const [, path, id] = /^soffritto:\/\/([\w-]+)\/(\w+)$/.exec(url) ?? [];
	const kind = path && kindOfPath(path);
	return kind ? { kind, id } : undefined;
}

const links = /\[((?:\\.|[^[\]\\])*)\]\((soffritto:\/\/[^\s()]*)\)/g;

/** The text between the mentions, and the mentions. One that we don't know is only its name. */
export function splitMentions(text: string): (string | Mention)[] {
	const parts: (string | Mention)[] = [];
	let end = 0;
	for (const link of text.matchAll(links)) {
		const name = link[1].replace(/\\(.)/g, "$1");
		const mention = parseMentionUrl(link[2]);
		parts.push(
			text.slice(end, link.index),
			mention ? { ...mention, name } : name,
		);
		end = link.index + link[0].length;
	}
	parts.push(text.slice(end));
	return parts.filter((part) => part !== "");
}

export const mentionsIn = (text: string) =>
	splitMentions(text).filter((part) => typeof part !== "string");

/** Only the names, for places that show plain text, such as a title. */
export const withoutMentionLinks = (text: string) =>
	splitMentions(text)
		.map((part) => (typeof part === "string" ? part : part.name))
		.join("");
