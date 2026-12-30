import { describe, expect, test } from "vitest";
import type { FilterOperator, FilterVariant } from "#/lib/data-table-types";
import { matchesFilter, matchesFilters } from "./filters";
import { createListConfig } from "./list-config";
import { listArgsOf, toListQuery } from "./query";
import { fromSearchParams, toSearchParams } from "./search-params";

type Case = [
	stored: unknown,
	operator: FilterOperator,
	value: string | string[],
	passes: boolean,
];

const cases: Record<FilterVariant, Case[]> = {
	text: [
		["Leek soup", "iLike", "SOUP", true],
		["Leek soup", "iLike", "stew", false],
		["Leek soup", "notILike", "stew", true],
		["Leek", "eq", "leek", true],
		["Leek soup", "eq", "leek", false],
		["Leek soup", "ne", "leek", true],
		["Crème fraîche", "iLike", "creme", true],
		["Crème", "eq", "creme", true],
		[undefined, "iLike", "leek", false],
		[undefined, "ne", "leek", true],
		["", "isEmpty", "", true],
		[null, "isEmpty", "", true],
		["Leek", "isNotEmpty", "", true],
	],
	number: [
		// As text, 9 would be larger than 10.
		[9, "lt", "10", true],
		[10, "lt", "10", false],
		[10, "lte", "10", true],
		[11, "gt", "10", true],
		[10, "gte", "10", true],
		[1, "eq", "1.0", true],
		[0, "isEmpty", "", false],
		[5, "isBetween", ["1", "10"], true],
		[11, "isBetween", ["1", "10"], false],
		[11, "isBetween", ["1", ""], true],
		[0, "isBetween", ["", "10"], true],
		[undefined, "isBetween", ["", "10"], false],
		[5, "isBetween", ["10", "1"], false],
		[undefined, "lt", "10", false],
		[undefined, "gt", "-5", false],
	],
	date: [
		["2026-12-30", "eq", "2026-12-30", true],
		["2026-12-29", "lt", "2026-12-30", true],
		["2026-12-30", "lt", "2026-12-30", false],
		["2027-01-01", "gt", "2026-12-30", true],
		["2026-12-31", "isBetween", ["2026-12-30", "2027-01-02"], true],
		[undefined, "gt", "2026-12-30", false],
		[undefined, "lt", "2026-12-30", false],
	],
	boolean: [
		[true, "eq", "true", true],
		[false, "eq", "false", true],
		[undefined, "eq", "false", true],
		[undefined, "ne", "true", true],
	],
	select: [
		["vegan", "inArray", ["vegan", "quick"], true],
		["vegan", "notInArray", ["quick"], true],
		[["vegan", "quick"], "inArray", ["quick", "cheap"], true],
		[["vegan", "quick"], "inArray", ["cheap"], false],
		[["vegan", "quick"], "notInArray", ["quick", "cheap"], false],
		[["vegan", "quick"], "notInArray", ["cheap"], true],
		[["vegan", "quick"], "eq", "quick", true],
		[["vegan", "quick"], "ne", "quick", false],
		[undefined, "inArray", ["cheap"], false],
		[undefined, "notInArray", ["cheap"], true],
		[[], "notInArray", ["cheap"], true],
		[[], "isEmpty", "", true],
	],
};

for (const [variant, rows] of Object.entries(cases)) {
	test.each(
		rows,
	)(`${variant}: %j %s %j is %s`, (stored, operator, value, passes) => {
		expect(
			matchesFilter(stored, variant as FilterVariant, { operator, value }),
		).toBe(passes);
	});
}

test("refuses to compare a moment with a day", () => {
	expect(() =>
		matchesFilter(1798588800000, "date", {
			operator: "eq",
			value: "2026-12-30",
		}),
	).toThrow("Only days can be filtered");
});

const config = createListConfig<{
	name: string;
	tags: string[];
	prepMinutes: number;
	cookMinutes: number;
}>()({
	columns: {
		name: {},
		tags: { variant: "select", enableSorting: false },
		minutes: {
			accessorFn: (row) => row.prepMinutes + row.cookMinutes,
			variant: "number",
			enableSorting: false,
		},
	},
	defaultSorting: [{ id: "name", desc: false }],
});

/** What the server would filter by if someone opened this address. */
function open(address: string) {
	return toListQuery(config, config.parse(address));
}

describe("a list with several filters", () => {
	const soup = {
		name: "Soup",
		tags: ["vegan", "quick"],
		prepMinutes: 5,
		cookMinutes: 15,
	};

	test.each([
		["all of the tags", "?tags=eq.vegan&tags=eq.quick", true],
		["not all of the tags", "?tags=eq.vegan&tags=eq.cheap", false],
		["any of the tags", "?tags=vegan,cheap", true],
		["both fields", "?tags=vegan&minutes=lt.30", true],
		["a computed value", "?minutes=between.20,20", true],
		["only one field", "?tags=vegan&minutes=gt.30", false],
		["one of two fields", "?tags=vegan&minutes=gt.30&joinOperator=or", true],
		["no filters", "", true],
	])("%s", (_, address, passes) => {
		expect(matchesFilters(config, open(address), soup)).toBe(passes);
	});
});

describe("list arguments", () => {
	const schema = listArgsOf(config);
	const paginationOpts = { numItems: 25, cursor: null };
	const valid = { ...open("?tags=vegan"), paginationOpts };

	test("accepts what the address holds", () => {
		expect(schema.safeParse(valid).success).toBe(true);
	});

	test.each([
		["an unknown field", { id: "secret", operator: "eq", value: "x" }],
		[
			"a field that can't be filtered",
			{ id: "name", operator: "eq", value: "x" },
		],
		["an unknown operator", { id: "tags", operator: "like", value: "x" }],
		["an operator of another kind", { id: "tags", operator: "lt", value: "x" }],
		["a number that isn't one", { id: "minutes", operator: "lt", value: "x" }],
	])("refuses %s", (_, filter) => {
		expect(schema.safeParse({ ...valid, filters: [filter] }).success).toBe(
			false,
		);
	});

	test("refuses to sort by a field without an index", () => {
		const sort = { id: "tags", desc: false };
		expect(schema.safeParse({ ...valid, sort }).success).toBe(false);
	});

	test("sorts by the default when the address names an unknown field", () => {
		expect(open("?sort=secret.asc").sort).toEqual({ id: "name", desc: false });
	});
});

test("search parameters survive the way through the router", () => {
	const params = new URLSearchParams(
		"tags=eq.vegan&tags=eq.a%2Cb&minutes=1.0&sort=name.desc",
	);
	expect(toSearchParams(fromSearchParams(params)).toString()).toBe(
		params.toString(),
	);
});
