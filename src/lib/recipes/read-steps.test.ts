import { expect, it } from "vitest";
import { readSteps } from "./read-steps";

it("makes a step of each paragraph", () => {
	expect(readSteps("Chop it.\nFinely.\n\nFry it.\n")).toEqual([
		"Chop it.\nFinely.",
		"Fry it.",
	]);
	expect(readSteps("Chop it.\r\n\r\nFry it.")).toEqual(["Chop it.", "Fry it."]);
});

it("makes a step of each line if there are no paragraphs", () => {
	expect(readSteps("1. Chop it.\n2) Fry it.")).toEqual(["Chop it.", "Fry it."]);
});

it("leaves out numbers, but not amounts", () => {
	expect(
		readSteps("Schritt 1\nZwiebeln hacken.\n\nSchritt 2\n200 g Mehl dazu."),
	).toEqual(["Zwiebeln hacken.", "200 g Mehl dazu."]);
});
