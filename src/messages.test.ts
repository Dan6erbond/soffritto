import { expect, test } from "vitest";
import de from "../messages/de.json";
import en from "../messages/en.json";

/** Each message with the placeholders it uses. */
function describeMessages(messages: Record<string, unknown>) {
	return Object.fromEntries(
		Object.entries(messages).map(([key, text]) => [
			key,
			[...new Set(JSON.stringify(text).match(/\{\w+\}/g))].sort(),
		]),
	);
}

test("every text exists in English and German, with the same placeholders", () => {
	expect(describeMessages(de)).toEqual(describeMessages(en));
});
