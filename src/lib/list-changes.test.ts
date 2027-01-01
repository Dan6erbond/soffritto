import { expect, it } from "vitest";
import { listChanges } from "./list-changes";

const list = (text: string) =>
	text.split(" ").map((entry) => ({ id: entry[0], entry }));
const changes = (before: string, after: string) =>
	listChanges(list(before), list(after)).map((change) => [
		change.kind,
		"after" in change ? change.after.id : change.before.id,
	]);

it("says what came, went and changed", () => {
	expect(changes("a b c", "a b2 d")).toEqual([
		["edited", "b"],
		["removed", "c"],
		["added", "d"],
	]);
	expect(changes("a b", "a b")).toEqual([]);
});

it("names only the entry that someone moved", () => {
	expect(changes("a b c d", "d a b c")).toEqual([["moved", "d"]]);
	expect(changes("a b c d", "d2 a b c")).toEqual([["edited", "d"]]);
	expect(changes("a b c", "b c")).toEqual([["removed", "a"]]);
});
