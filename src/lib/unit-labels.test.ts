import { expect, test } from "vitest";
import { m } from "#/paraglide/messages";
import { unitLabels } from "./unit-labels";

test("the label of a unit follows the amount", () => {
	expect(unitLabels.cup({ count: 1 })).toBe("cup");
	expect(unitLabels.cup({ count: 2 })).toBe("cups");
	expect(m.unit_pinch({ count: 1 }, { locale: "de" })).toBe("Prise");
	expect(m.unit_pinch({ count: 1.5 }, { locale: "de" })).toBe("Prisen");
	expect(unitLabels.g({ count: 2 })).toBe("g");
});
