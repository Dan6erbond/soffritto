import { expect, test } from "vitest";
import {
	mentionLink,
	mentionsIn,
	parseMentionUrl,
	splitMentions,
	withoutMentionLinks,
} from "./mentions";

const garlic = { kind: "ingredient", id: "jh7abc", name: "Garlic" } as const;

test("a mention survives the way into a text and back", () => {
	const odd = { ...garlic, name: "Cheese [old] \\ (hard)" };
	const text = `Is ${mentionLink(garlic)} good with ${mentionLink(odd)}?`;
	expect(text).toContain("[Garlic](soffritto://ingredients/jh7abc)");
	expect(splitMentions(text)).toEqual(["Is ", garlic, " good with ", odd, "?"]);
	expect(mentionsIn(text)).toEqual([garlic, odd]);
	expect(withoutMentionLinks(text)).toBe(
		"Is Garlic good with Cheese [old] \\ (hard)?",
	);
});

test("an unknown kind and other links aren't mentions", () => {
	expect(parseMentionUrl("soffritto://spaceships/abc")).toBeUndefined();
	expect(
		parseMentionUrl("https://example.com/ingredients/abc"),
	).toBeUndefined();
	expect(withoutMentionLinks("[Rocket](soffritto://spaceships/abc)")).toBe(
		"Rocket",
	);
	const text = "[a](https://example.com) [ ] and [b]";
	expect(splitMentions(text)).toEqual([text]);
});
