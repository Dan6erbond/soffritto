import type { FunctionArgs } from "convex/server";
import { afterEach, expect, test, vi } from "vitest";
import { generateId } from "#/lib/id";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { finishJob, seedWorkspace, setupConvex } from "./test.setup";

const {
	add,
	listBought,
	listOpen,
	mark,
	openCounts,
	search,
	update,
	usedDetails,
} = api.groceries;
type Added = FunctionArgs<typeof add>["items"][number];

afterEach(() => {
	vi.useRealTimers();
});

async function setup() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const { owner, member } = seed;
	const workspaceId = seed.workspace._id;
	const lists = () => owner.query(api.groceryLists.list, { workspaceId });
	const [first] = await lists();
	const leek = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Leek", de: "Lauch" },
		category: "produce",
	});
	const card = (
		item: Added["item"],
		values: Partial<Omit<Added, "item">> = {},
	): Added => ({
		clientId: generateId(),
		item,
		details: [],
		need: { id: generateId() },
		...values,
	});
	const put = async (...items: Added[]) => {
		await member.mutation(add, { workspaceId, items });
	};
	const open = () => owner.query(listOpen, { workspaceId });
	const bought = (listId = first._id) =>
		owner.query(listBought, { workspaceId, listId });
	const addList = (name: string) =>
		owner.mutation(api.groceryLists.create, { workspaceId, name });
	return {
		...seed,
		t,
		workspaceId,
		lists,
		first,
		leek,
		card,
		put,
		open,
		bought,
		addList,
	};
}

const amount = (value: number) => ({ value, unit: "piece" as const });

test("outsiders can neither read nor change groceries", async () => {
	const { t, outsider, workspaceId, first, leek, card, put } = await setup();
	const added = card({ ingredientId: leek });
	await put(added);
	const { clientId } = added;
	const listId = first._id;
	for (const [someone, error] of [
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => someone.query(listOpen, { workspaceId }),
			() => someone.query(listBought, { workspaceId, listId }),
			() => someone.query(openCounts, { workspaceId }),
			() => someone.mutation(add, { workspaceId, items: [added] }),
			() =>
				someone.mutation(mark, {
					workspaceId,
					clientIds: [clientId],
					isBought: true,
				}),
			() => someone.mutation(update, { workspaceId, clientId, details: [] }),
			() => someone.query(search, { workspaceId, listId, text: "leek" }),
			() => someone.query(usedDetails, { workspaceId, clientId }),
			() => someone.query(api.groceryLists.list, { workspaceId }),
			() => someone.query(api.groceryLists.listArchived, { workspaceId }),
			() =>
				someone.mutation(api.groceryLists.create, { workspaceId, name: "x" }),
			() => someone.mutation(api.groceryLists.sort, { workspaceId, order: [] }),
			() =>
				someone.mutation(api.groceryLists.update, {
					workspaceId,
					listId,
					name: "x",
				}),
			() => someone.mutation(api.groceryLists.archive, { workspaceId, listId }),
			() => someone.mutation(api.groceryLists.restore, { workspaceId, listId }),
		]) {
			await expect(call()).rejects.toThrow(error);
		}
	}
});

test("records of another workspace are refused", async () => {
	const { outsider, first, leek, card } = await setup();
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: workspaceId }] = await outsider.query(api.workspaces.list);
	const [{ _id: listId }] = await outsider.query(api.groceryLists.list, {
		workspaceId,
	});
	const put = (item: Added) =>
		outsider.mutation(add, { workspaceId, items: [item] });

	await expect(put(card({ ingredientId: leek }))).rejects.toThrow(
		"ingredient_not_found",
	);
	await expect(
		put(card({ name: "Matches" }, { listId: first._id })),
	).rejects.toThrow("grocery_list_not_found");
	await expect(
		put(card({ name: "x" }, { need: { id: "1", partId: leek } })),
	).rejects.toThrow("ingredient_not_found");
	await expect(
		outsider.query(listBought, { workspaceId, listId: first._id }),
	).rejects.toThrow("grocery_list_not_found");
	expect(listId).not.toBe(first._id);
});

test("two people who add the same thing get one card with both needs", async () => {
	const { owner, member, workspaceId, leek, card, open } = await setup();
	const two = card(
		{ ingredientId: leek },
		{ need: { id: "a", amount: amount(2) } },
	);
	const three = card(
		{ ingredientId: leek },
		{ need: { id: "b", amount: amount(3) } },
	);
	await Promise.all([
		owner.mutation(add, { workspaceId, items: [two] }),
		member.mutation(add, { workspaceId, items: [three] }),
	]);
	const cards = await open();
	expect(cards).toHaveLength(1);
	expect(cards[0]).toMatchObject({
		name: { en: "Leek" },
		category: "produce",
		created: { by: { username: "olga" } },
	});
	expect(cards[0].needs.map(({ amount }) => amount?.value)).toEqual([2, 3]);
});

test("a change that arrives twice has no effect", async () => {
	const { owner, workspaceId, leek, card, put, open } = await setup();
	const first = card({ ingredientId: leek });
	const second = card(
		{ ingredientId: leek },
		{ need: { id: "b", amount: amount(1) } },
	);
	await put(first, second);
	await put(first, second);
	const [{ needs }] = await open();
	expect(needs).toHaveLength(2);

	const args = { workspaceId, clientIds: [first.clientId], isBought: true };
	await owner.mutation(mark, args);
	await put(second);
	expect(await open()).toEqual([]);
});

test("a name finds what exists already, and otherwise becomes one article", async () => {
	const { owner, member, workspaceId, leek, card, put, open } = await setup();
	await put(card({ name: "LAUCH" }), card({ name: "Matches" }));
	await Promise.all([
		owner.mutation(add, { workspaceId, items: [card({ name: "matches" })] }),
		member.mutation(add, { workspaceId, items: [card({ name: "Mátches" })] }),
	]);
	const cards = await open();
	expect(
		cards.map(({ item, name, category }) => [item, name, category]),
	).toEqual([
		[{ ingredientId: leek }, { en: "Leek", de: "Lauch" }, "produce"],
		[{ articleId: expect.any(String) }, { en: "Matches" }, "other"],
	]);
});

test("other details make another card", async () => {
	const { leek, card, put, open } = await setup();
	const item = { ingredientId: leek };
	await put(
		card(item, { details: ["red"] }),
		card(item, { details: ["yellow"] }),
		card(item, { details: ["Red"] }),
	);
	expect((await open()).map(({ details }) => details)).toEqual([
		["red"],
		["yellow"],
	]);
});

test("a bought card keeps its needs until it's used again", async () => {
	const { owner, workspaceId, leek, card, put, open, bought } = await setup();
	const item = { ingredientId: leek };
	const old = card(item, { need: { id: "old", amount: amount(2) } });
	await put(old);
	const { clientId } = old;
	const tick = (isBought: boolean) =>
		owner.mutation(mark, { workspaceId, clientIds: [clientId], isBought });

	vi.useFakeTimers({ toFake: ["Date"] });
	await tick(true);
	vi.advanceTimersByTime(1000);
	await tick(true);
	expect(await bought()).toMatchObject([{ needs: [{ id: "old" }] }]);
	await tick(false);
	expect(await open()).toMatchObject([{ needs: [{ id: "old" }] }]);

	await tick(true);
	await put(card(item, { need: { id: "new" } }));
	expect(await bought()).toEqual([]);
	expect(await open()).toMatchObject([{ clientId, needs: [{ id: "new" }] }]);

	// The app puts a card back under the id that it knows.
	await tick(true);
	await put({ ...old, need: { id: "again" } });
	expect(await open()).toMatchObject([{ clientId, needs: [{ id: "again" }] }]);
});

test("a removed card stays among the recent things of its list", async () => {
	const { owner, workspaceId, first, leek, card, put, open, bought } =
		await setup();
	const count = async () => {
		const [{ count }] = await owner.query(openCounts, { workspaceId });
		return count;
	};
	vi.useFakeTimers({ toFake: ["Date"] });
	const leeks = card({ ingredientId: leek });
	const matches = card({ name: "Matches" });
	await put(leeks);
	await put(matches);
	expect(await count()).toBe(2);

	vi.advanceTimersByTime(1000);
	const { clientId } = matches;
	await owner.mutation(mark, {
		workspaceId,
		clientIds: [clientId],
		isBought: true,
	});
	vi.advanceTimersByTime(1000);
	await owner.mutation(mark, {
		workspaceId,
		clientIds: [leeks.clientId],
		isBought: true,
	});
	expect(await open()).toEqual([]);
	expect(await count()).toBe(0);
	expect(await bought()).toMatchObject([
		{ clientId: leeks.clientId, listId: first._id },
		{ clientId },
	]);

	await put(card({ name: "matches" }));
	expect(await open()).toMatchObject([{ clientId }]);
	expect(await count()).toBe(1);
});

test("a card goes to its usual list, unless that one is archived", async () => {
	const { owner, workspaceId, first, leek, card, put, open, addList } =
		await setup();
	const asian = await addList("Asian store");
	const added = card({ ingredientId: leek });
	const { clientId } = added;
	await put(added);
	await owner.mutation(update, {
		workspaceId,
		clientId,
		listId: asian,
		isUsualList: true,
	});
	await owner.mutation(mark, {
		workspaceId,
		clientIds: [clientId],
		isBought: true,
	});
	await owner.mutation(mark, {
		workspaceId,
		clientIds: [clientId],
		isBought: true,
	});

	await put(card({ ingredientId: leek }));
	expect(await open()).toMatchObject([{ listId: asian }]);
	expect(await owner.query(openCounts, { workspaceId })).toEqual([
		{ listId: first._id, count: 0 },
		{ listId: asian, count: 1 },
	]);

	const { archive } = api.groceryLists;
	await owner.mutation(archive, { workspaceId, listId: asian });
	expect(await open()).toEqual([]);
	await put(card({ ingredientId: leek }));
	expect(await open()).toMatchObject([{ listId: first._id }]);
});

test("a card that moves to a list with the same thing joins it", async () => {
	const { owner, workspaceId, leek, card, put, open, bought, addList } =
		await setup();
	const listId = await addList("Asian store");
	const item = { ingredientId: leek };
	const here = card(item, { need: { id: "a", amount: amount(1) } });
	const there = card(item, { listId, need: { id: "b", amount: amount(2) } });
	await put(here, there);
	const { clientId } = here;
	await owner.mutation(update, { workspaceId, clientId, listId });
	expect(await open()).toMatchObject([
		{ clientId, listId, needs: [{ id: "b" }, { id: "a" }] },
	]);
	expect(await bought(listId)).toEqual([]);
});

test("lists are sorted, and the last one can't be archived", async () => {
	const { member, workspaceId, first, lists, addList } = await setup();
	const { archive, restore, sort, listArchived } = api.groceryLists;
	const names = async () => (await lists()).map(({ name }) => name);
	expect(await names()).toEqual([undefined]);
	const listId = first._id;
	await expect(
		member.mutation(archive, { workspaceId, listId }),
	).rejects.toThrow("last_grocery_list");

	const asian = await addList("Asian store");
	const order: Id<"groceryLists">[] = [asian];
	await member.mutation(sort, { workspaceId, order });
	expect(await names()).toEqual(["Asian store", undefined]);

	await member.mutation(archive, { workspaceId, listId: asian });
	expect(await names()).toEqual([undefined]);
	expect(await member.query(listArchived, { workspaceId })).toMatchObject([
		{ name: "Asian store" },
	]);
	// The default list stays.
	await member.mutation(restore, { workspaceId, listId: asian });
	expect(await names()).toEqual([undefined, "Asian store"]);
});

test("two articles can't have the same name", async () => {
	const { owner, outsider, workspaceId, card, put, open } = await setup();
	await put(card({ name: "Matches" }), card({ name: "Soap" }));
	const [, soap] = await open();
	if (!("articleId" in soap.item)) throw new Error("Not an article");
	const { articleId } = soap.item;
	const rename = (name: string) => ({ workspaceId, articleId, name });
	const { archive, restore, update } = api.articles;

	await expect(owner.mutation(update, rename("MATCHES"))).rejects.toThrow(
		"article_exists",
	);
	await owner.mutation(update, rename("Hand soap"));
	expect((await open())[1].name).toEqual({ en: "Hand soap" });
	for (const call of [
		() => outsider.mutation(update, rename("Mine")),
		() => outsider.mutation(archive, { workspaceId, articleId }),
		() => outsider.mutation(restore, { workspaceId, articleId }),
	]) {
		await expect(call()).rejects.toThrow("workspace_not_found");
	}
});

test("everything that can be picked has a row", async () => {
	const { t, owner, workspaceId, leek, card, put } = await setup();
	const rows = () => t.run((ctx) => ctx.db.query("groceryChoices").take(10));
	expect(await rows()).toMatchObject([
		{ item: { ingredientId: leek }, searchText: "lauch leek", isStaple: false },
	]);

	await put(card({ ingredientId: leek }), card({ name: "Matches" }));
	await owner.mutation(api.ingredients.update, {
		workspaceId,
		ingredientId: leek,
		name: { en: "Leeks" },
		isStaple: true,
	});
	expect(await rows()).toMatchObject([
		{ sortName: { en: "leeks", de: "leeks" }, isStaple: true },
		{ category: "other", searchText: "matches" },
	]);
});

test("the job adds what is missing, and nothing twice", async () => {
	const { t, lists } = await setup();
	// As it was before there were groceries, which none of our functions can bring back.
	await t.run(async (ctx) => {
		for (const table of ["groceryLists", "groceryChoices"] as const) {
			for (const { _id } of await ctx.db.query(table).take(10)) {
				await ctx.db.delete(_id);
			}
		}
	});
	vi.useFakeTimers();
	for (let run = 0; run < 2; run++) {
		await t.mutation(internal.groceries.prepare, {});
		await finishJob(t);
		expect(await lists()).toHaveLength(1);
		const rows = await t.run((ctx) => ctx.db.query("groceryChoices").take(10));
		expect(rows).toHaveLength(1);
	}
});

test("the same thing is on a list twice if its details differ", async () => {
	const { owner, workspaceId, first, leek, card, put, open } = await setup();
	const item = { ingredientId: leek };
	const jug = card(item, { details: ["jug"] });
	await put(jug, card(item, { details: ["UHT", "large"] }), card(item));
	await put(card(item, { details: ["Large", "uht"] }));
	const details = (await open()).map(({ details }) => details);
	expect(details).toHaveLength(3);
	expect(details).toEqual(
		expect.arrayContaining([["jug"], ["UHT", "large"], []]),
	);

	const listId = first._id;
	const find = (text: string) =>
		owner.query(search, { workspaceId, listId, text });
	const { clientId } = jug;
	await owner.mutation(mark, {
		workspaceId,
		clientIds: [clientId],
		isBought: true,
	});
	const { things, cards } = await find("lauc");
	expect(things).toMatchObject([{ item, name: { en: "Leek" } }]);
	expect(cards).toHaveLength(3);
	expect(await find(" ")).toEqual({ things: [], cards: [] });

	const used = await owner.query(usedDetails, { workspaceId, clientId });
	expect(new Set(used)).toEqual(new Set(["jug", "UHT", "large"]));

	// Now both are the same, so they become one.
	await owner.mutation(update, {
		workspaceId,
		clientId,
		details: ["uht", "LARGE"],
	});
	expect((await find("leek")).cards).toHaveLength(2);
});

test("the search finds articles, but nothing that's archived", async () => {
	const { owner, workspaceId, first, leek, card, put } = await setup();
	await put(card({ name: "Leek candles" }));
	const find = async () => {
		const found = await owner.query(search, {
			workspaceId,
			listId: first._id,
			text: "leek",
		});
		return found.things.map(({ name }) => name.en).sort();
	};
	expect(await find()).toEqual(["Leek", "Leek candles"]);
	await owner.mutation(api.ingredients.archive, {
		workspaceId,
		ingredientId: leek,
	});
	expect(await find()).toEqual(["Leek candles"]);
});
