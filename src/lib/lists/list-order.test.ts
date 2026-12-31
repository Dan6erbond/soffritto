import { expect, test } from "vitest";
import { ingredientList } from "./ingredients";
import { archivedScope, listOrder } from "./list-order";
import { toListQuery } from "./query";

test.each([
	["", "active", "chosen"],
	["?category=in.dairy", "active", "chosen"],
	["?archived=eq.false", "active", "chosen"],
	["?archived=eq.true", "archived", "archivedAt"],
	["?archived=eq.true&category=in.dairy", "archived", "archivedAt"],
	["?archived=eq.true&category=in.dairy&joinOperator=or", "all", "chosen"],
	["?archived=eq.true&search=milk", "archived", "bestMatch"],
])("%s reads %s ones, ordered by %s", (address, scope, order) => {
	const asked = toListQuery(ingredientList, ingredientList.parse(address));
	expect(archivedScope(asked)).toBe(scope);
	expect(listOrder(asked)).toBe(order);
});
