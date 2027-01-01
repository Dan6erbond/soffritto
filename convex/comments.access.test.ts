import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { NewComment } from "#/lib/schemas/comment";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { seedWorkspace, setupConvex } from "./test.setup";

const { create, list, rating, remove, setIdea, update } = api.comments;

const write = (text: string) => JSON.stringify(plainToRichText(text));

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

async function setup() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	const recipeId = await seed.member.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Leek soup" },
		servings: 4,
		lines: [],
		steps: [],
		tags: [],
	});
	const recipe = { workspaceId, recipeId };
	const add = (values: NewComment, by = seed.member) =>
		by.mutation(create, { ...recipe, ...values });
	const show = async (parentId?: Id<"comments">, by = seed.member) => {
		const paginationOpts = { numItems: 25, cursor: null };
		const args = { ...recipe, parentId, paginationOpts };
		return (await by.query(list, args)).page;
	};
	return { ...seed, t, recipe, add, show };
}

test("every rating counts the same, also several by one person", async () => {
	const { member, owner, recipe, add } = await setup();
	expect(await member.query(rating, recipe)).toEqual({ count: 0 });
	await add({ stars: 5 });
	await add({ stars: 4, text: write("Good") });
	const id = await add({ stars: 3 }, owner);
	await add({ text: write("No stars") });
	expect(await member.query(rating, recipe)).toEqual({ count: 3, average: 4 });

	await owner.mutation(remove, { ...recipe, id });
	const left = await member.query(rating, recipe);
	expect(left).toEqual({ count: 2, average: 4.5 });
});

test("answers stay below their comment, oldest first", async () => {
	const { owner, add, show } = await setup();
	const parentId = await add({ text: write("With oat milk?") });
	const first = await add({ parentId, text: write("Yes") }, owner);
	const second = await add({ parentId, text: write("Thanks") });

	expect(await show()).toMatchObject([{ _id: parentId, answerCount: 2 }]);
	const answers = await show(parentId);
	expect(answers.map(({ _id }) => _id)).toEqual([first, second]);

	const nested = add({ parentId: first, text: write("Deeper") });
	await expect(nested).rejects.toThrow("comment_answer_invalid");
	const rated = add({ parentId, stars: 5 });
	await expect(rated).rejects.toThrow("comment_answer_invalid");
});

test("a comment needs text or stars", async () => {
	const { member, recipe, add } = await setup();
	await expect(add({})).rejects.toThrow("comment_empty");
	await expect(add({ text: write(" ") })).rejects.toThrow("comment_empty");
	const id = await add({ stars: 4 });
	const cleared = member.mutation(update, { ...recipe, id, stars: null });
	await expect(cleared).rejects.toThrow("comment_empty");
});

test("people change their own comments, and an owner can delete any", async () => {
	const { t, owner, member, recipe, add, show } = await setup();
	const own = await add({ text: write("Mine") });
	const other = await add({ text: write("Olga's") }, owner);
	const text = write("Changed");
	const changed = owner.mutation(update, { ...recipe, id: own, text });
	await expect(changed).rejects.toThrow("not_allowed");
	const removed = member.mutation(remove, { ...recipe, id: other });
	await expect(removed).rejects.toThrow("not_allowed");

	await add({ parentId: own, text: write("An answer") });
	await owner.mutation(remove, { ...recipe, id: own });
	await t.finishAllScheduledFunctions(vi.runAllTimers);
	expect((await show()).map(({ _id }) => _id)).toEqual([other]);
	expect(await show(own)).toEqual([]);
});

test("everyone can mark an idea as done", async () => {
	const { owner, recipe, add, show } = await setup();
	const id = await add({ text: write("Try lime"), idea: "open" });
	await owner.mutation(setIdea, { ...recipe, id, idea: "done" });
	expect(await show()).toMatchObject([{ idea: "done" }]);
});

test("outsiders see and change nothing", async () => {
	const { outsider, recipe, add, show } = await setup();
	const id = await add({ stars: 5 });
	await expect(show(undefined, outsider)).rejects.toThrow();
	await expect(outsider.query(rating, recipe)).rejects.toThrow();
	await expect(add({ stars: 1 }, outsider)).rejects.toThrow();
	const removed = outsider.mutation(remove, { ...recipe, id });
	await expect(removed).rejects.toThrow();
});
