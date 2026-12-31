/// <reference types="vite/client" />
import {
	type DataModelFromSchemaDefinition,
	defineSchema,
	defineTable,
	type GenericMutationCtx,
} from "convex/server";
import { v } from "convex/values";
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { createListConfig } from "#/lib/lists/list-config";
import { listArgsOf, toListQuery } from "#/lib/lists/query";
import { paginateList } from "./lib/lists";
import { createSearch } from "./lib/search";

// Nothing in the app can be searched yet, so these tests bring their own table.
const schema = defineSchema({
	dishes: defineTable({
		owner: v.string(),
		name: v.string(),
		minutes: v.number(),
		searchText: v.optional(v.string()),
	}).searchIndex("search_text", {
		searchField: "searchText",
		filterFields: ["owner"],
	}),
});
type Model = DataModelFromSchemaDefinition<typeof schema>;

const modules = import.meta.glob("./_generated/*.js");

const { triggers, rebuildTable } = createSearch<Model>({
	dishes: { searchText: (dish) => dish.name },
});

const config = createListConfig<{ name: string; minutes: number }>()({
	columns: { name: {}, minutes: { variant: "number" } },
	defaultSorting: [{ id: "name", desc: false }],
	searchable: true,
});

function setup() {
	const t = convexTest(schema, modules);
	const write = <T>(run: (ctx: GenericMutationCtx<Model>) => Promise<T>) =>
		t.run((ctx) => run(triggers.wrapDB(ctx)));
	const add = (...names: string[]) =>
		write(async (ctx) => {
			for (const [minutes, name] of names.entries()) {
				await ctx.db.insert("dishes", { owner: "ours", name, minutes });
			}
		});
	const search = (address: string, cursor: string | null = null) => {
		const args = listArgsOf(config).parse({
			...toListQuery(config, config.parse(address)),
			paginationOpts: { numItems: 25, cursor },
		});
		return t.run(async (ctx) => {
			const { page, continueCursor } = await paginateList(config, args, {
				sources: {
					name: () => expect.fail("A search doesn't read in this order."),
					minutes: () => expect.fail("A search doesn't read in this order."),
				},
				searchSource: (text) =>
					ctx.db
						.query("dishes")
						.withSearchIndex("search_text", (q) =>
							q.search("searchText", text).eq("owner", "ours"),
						),
				toRow: ({ name, minutes }) => ({ name, minutes }),
			});
			return { names: page.map((dish) => dish.name).sort(), continueCursor };
		});
	};
	return { t, write, add, search };
}

test("ignores case and accents", async () => {
	const { add, search } = setup();
	await add("Crème brûlée", "Weißbrot");
	expect((await search("?search=CREME")).names).toEqual(["Crème brûlée"]);
	expect((await search("?search=weissbrot")).names).toEqual(["Weißbrot"]);
	expect((await search("?search=Weißbrot")).names).toEqual(["Weißbrot"]);
});

test("finds a record by its new name after a change", async () => {
	const { write, add, search } = setup();
	await add("Soup");
	await write(async (ctx) => {
		const dish = await ctx.db.query("dishes").unique();
		if (dish) await ctx.db.patch("dishes", dish._id, { name: "Stew" });
	});
	expect((await search("?search=soup")).names).toEqual([]);
	expect((await search("?search=stew")).names).toEqual(["Stew"]);
});

test("combines with the filters", async () => {
	const { add, search } = setup();
	await add("Soup 0", "Soup 1", "Soup 2", "Stew 3");
	expect((await search("?search=soup&minutes=gte.1")).names).toEqual([
		"Soup 1",
		"Soup 2",
	]);
});

test("returns the matches in pages, without gaps or repeats", async () => {
	const { add, search } = setup();
	const soups = Array.from({ length: 60 }, (_, index) => `Soup ${index}`);
	await add(...soups);
	const found: string[] = [];
	let cursor: string | null = null;
	for (const size of [25, 25, 10]) {
		const page = await search("?search=soup", cursor);
		expect(page.names).toHaveLength(size);
		found.push(...page.names);
		cursor = page.continueCursor;
	}
	expect(found.sort()).toEqual(soups.sort());
});

test("reads on when the filters leave most matches out", async () => {
	const { add, search } = setup();
	await add(...Array.from({ length: 100 }, (_, index) => `Soup ${index}`));
	const { names } = await search("?search=soup&minutes=gte.99");
	expect(names).toEqual(["Soup 99"]);
});

test("a rebuild fills the records that were written without the trigger", async () => {
	const { t, search } = setup();
	await t.run(async (ctx) => {
		for (let index = 0; index < 150; index++) {
			const name = index === 149 ? "Crêpe" : "Soup";
			await ctx.db.insert("dishes", { owner: "ours", name, minutes: 1 });
		}
	});
	expect((await search("?search=crepe")).names).toEqual([]);

	const rebuild = (cursor: string | null) =>
		t.run((ctx) => rebuildTable(triggers.wrapDB(ctx), "dishes", cursor));
	const cursor = await rebuild(null);
	expect(cursor).not.toBeNull();
	expect(await rebuild(cursor)).toBeNull();
	expect((await search("?search=crepe")).names).toEqual(["Crêpe"]);
});

test("a list without a search refuses one", () => {
	const plain = createListConfig<{ name: string }>()({
		columns: { name: {} },
		defaultSorting: [{ id: "name", desc: false }],
	});
	const args = {
		...toListQuery(plain, plain.parse("")),
		paginationOpts: { numItems: 25, cursor: null },
	};
	const schema = listArgsOf(plain);
	expect(schema.safeParse(args).success).toBe(true);
	expect(schema.safeParse({ ...args, search: "soup" }).success).toBe(false);
});
