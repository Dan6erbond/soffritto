import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { stream } from "convex-helpers/server/stream";
/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { createListConfig } from "#/lib/lists/list-config";
import {
	listArgsOf,
	type PaginationOpts,
	toListQuery,
} from "#/lib/lists/query";
import { paginateList } from "./lib/lists";

// The app has no list yet, so these tests bring their own table.
const schema = defineSchema({
	dishes: defineTable({
		owner: v.string(),
		name: v.string(),
		tags: v.array(v.string()),
	}).index("by_owner_name", ["owner", "name"]),
});

const modules = import.meta.glob("./_generated/*.js");

const config = createListConfig<{ name: string; labels: string[] }>()({
	columns: {
		name: {},
		tags: {
			accessorFn: (row) => row.labels,
			variant: "select",
			enableSorting: false,
		},
	},
	defaultSorting: [{ id: "name", desc: false }],
});

const nameOf = (index: number) => `Dish ${String(index).padStart(4, "0")}`;

async function setup(count: number, tagsOf: (index: number) => string[]) {
	const t = convexTest(schema, modules);
	const add = (owner: string, name: string, tags: string[]) =>
		t.run((ctx) => ctx.db.insert("dishes", { owner, name, tags }));
	await t.run(async (ctx) => {
		for (let index = 0; index < count; index++) {
			await ctx.db.insert("dishes", {
				owner: "ours",
				name: nameOf(index),
				tags: tagsOf(index),
			});
		}
	});
	const list = (address: string, opts: Partial<PaginationOpts> = {}) => {
		const args = listArgsOf(config).parse({
			...toListQuery(config, config.parse(address)),
			paginationOpts: { numItems: 25, cursor: null, ...opts },
		});
		return t.run(async (ctx) => {
			const { page, ...rest } = await paginateList(config, args, {
				sources: {
					name: (order) =>
						stream(ctx.db, schema)
							.query("dishes")
							.withIndex("by_owner_name", (q) => q.eq("owner", "ours"))
							.order(order),
				},
				toRow: ({ name, tags }) => ({ name, labels: tags }),
			});
			return { names: page.map((dish) => dish.name), ...rest };
		});
	};
	return { add, list };
}

const everySecond = (index: number) => (index % 2 === 0 ? ["quick"] : []);

test("filters before it cuts pages, so they are full and don't overlap", async () => {
	const { add, list } = await setup(60, everySecond);
	await add("theirs", "Dish 0001b", ["quick"]);

	const first = await list("?tags=quick");
	const second = await list("?tags=quick", { cursor: first.continueCursor });

	expect(first).toMatchObject({ isDone: false });
	expect(first.names).toHaveLength(25);
	expect(second).toMatchObject({ isDone: true });
	expect([...first.names, ...second.names]).toEqual(
		Array.from({ length: 30 }, (_, index) => nameOf(index * 2)),
	);
});

test("sorts both ways", async () => {
	const { list } = await setup(3, () => []);
	expect((await list("?sort=name.desc")).names).toEqual([2, 1, 0].map(nameOf));
});

test("shows a row that is added between two loaded pages, once", async () => {
	const { add, list } = await setup(60, () => []);
	const { continueCursor } = await list("");
	await add("ours", "Dish 0010b", []);

	const first = await list("", { endCursor: continueCursor });
	const second = await list("", { cursor: continueCursor });

	expect(first.names).toHaveLength(26);
	expect(first.names).toContain("Dish 0010b");
	expect(second.names[0]).toBe(nameOf(25));
});

test("a filter that matches little returns short pages up to the last match", async () => {
	const { list } = await setup(1200, (index) =>
		index === 1100 ? ["rare"] : [],
	);

	const pages = [await list("?tags=rare")];
	while (!pages.at(-1)?.isDone && pages.length < 10) {
		const cursor = pages.at(-1)?.continueCursor;
		pages.push(await list("?tags=rare", { cursor }));
	}

	expect(pages.map((page) => page.names)).toEqual([[], [], [nameOf(1100)]]);
});
