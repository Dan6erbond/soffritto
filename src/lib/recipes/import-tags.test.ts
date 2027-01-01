import { expect, it } from "vitest";
import { sortImportedTags } from "./import-tags";

const known = ["Breakfast", "Crème", "Quick"];

it("takes over only tags that exist, written as they are here", () => {
	expect(
		sortImportedTags(["breakfast", "Sweet", "creme"], known, "existing"),
	).toEqual({ applied: ["Breakfast", "Crème"], suggested: ["Sweet"] });
});

it("takes over all tags if the workspace wants that", () => {
	expect(sortImportedTags(["breakfast", "Sweet"], known, "all")).toEqual({
		applied: ["Breakfast", "Sweet"],
		suggested: [],
	});
});

it("names a tag once, however the page writes it", () => {
	expect(sortImportedTags(["Sweet", "sweet", "SWEET"], [], "existing")).toEqual(
		{ applied: [], suggested: ["Sweet"] },
	);
});
