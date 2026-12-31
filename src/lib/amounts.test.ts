import { expect, test } from "vitest";
import { formatFraction, parseNumber } from "./amounts";

test.each([
	["1.5", 1.5],
	["1,5", 1.5],
	["0,125", 0.125],
	["1,500", 1500],
	["1.234,5", 1234.5],
	["1,234.5", 1234.5],
	[" 2 ", 2],
	["1 1/2", 1.5],
	["1½", 1.5],
])("reads %s as %d", (text, number) => {
	expect(parseNumber(text)).toBe(number);
});

test("says when a text is no number", () => {
	expect(parseNumber("some")).toBeNaN();
	expect(parseNumber("")).toBeNaN();
});

test.each([
	[1.5, "1½"],
	[0.25, "¼"],
	[0.33, "⅓"],
	[2.667, "2⅔"],
	[3, "3"],
	[1.47, undefined],
	[0.001, undefined],
])("writes %d as %s", (number, text) => {
	expect(formatFraction(number)).toBe(text);
});
