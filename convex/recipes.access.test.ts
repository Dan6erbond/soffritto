import type { FunctionArgs } from "convex/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toListQuery } from "#/lib/lists/query";
import { recipeList } from "#/lib/lists/recipes";
import type { Language } from "#/lib/schemas/common/localized";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex } from "./test.setup";

const {
	archive,
	create,
	get,
	list,
	listWith,
	preview,
	restore,
	search,
	update,
} = api.recipes;
type NewRecipe = Omit<FunctionArgs<typeof create>, "workspaceId">;
type NewLine = NewRecipe["lines"][number];

const newLine = (
	id: string,
	name: string,
	amount?: NewLine["amount"],
): NewLine => ({
	id,
	item: { newIngredient: { name: { en: name }, category: "produce" } },
	amount,
	isOptional: false,
});

const soup = {
	title: { en: "Leek soup", de: "Lauchsuppe" },
	servings: 4,
	lines: [newLine("a", "Leek", { value: 2, unit: "piece" })],
	steps: [],
	tags: ["Quick"],
} satisfies NewRecipe;

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

async function setup() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const { member } = seed;
	const workspaceId = seed.workspace._id;
	const add = (values: Partial<NewRecipe> = {}) =>
		member.mutation(create, { workspaceId, ...soup, ...values });
	const show = async (id: string) => {
		const recipe = await member.query(get, { workspaceId, id });
		if (!recipe) throw new Error("No recipe");
		return recipe;
	};
	const listArgs = (address: string, language: Language = "en") => ({
		...toListQuery(recipeList, recipeList.parse(address)),
		workspaceId,
		language,
		paginationOpts: { numItems: 25, cursor: null },
	});
	const titles = async (address = "", language: Language = "en") => {
		const { page } = await member.query(list, listArgs(address, language));
		return page.map(({ title }) => title[language] ?? title.en);
	};
	const ingredients = () =>
		member.query(api.ingredients.search, {
			workspaceId,
			text: "",
			language: "en",
		});
	const finishJobs = async () => {
		vi.advanceTimersByTime(1);
		await t.finishInProgressScheduledFunctions();
	};
	return {
		t,
		...seed,
		workspaceId,
		add,
		show,
		listArgs,
		titles,
		ingredients,
		finishJobs,
	};
}

test("creates what is new along with the recipe, and each only once", async () => {
	const { add, show, ingredients, member, workspaceId } = await setup();
	const clove = (en: string) => ({ value: 2, newMeasure: { name: { en } } });
	const recipeId = await add({
		lines: [
			newLine("a", "Garlic", clove("Clove")),
			newLine("b", " GARLIC", {
				value: 1,
				newMeasure: {
					name: { en: "clove" },
					amount: { value: 5, unit: "g" },
				},
			}),
			newLine("c", "Salt"),
		],
		tags: ["Quick", "quick", "Süss"],
	});
	expect((await ingredients()).map(({ name }) => name.en)).toEqual([
		"Garlic",
		"Salt",
	]);
	const recipe = await show(recipeId);
	const garlic = recipe.ingredients.find(({ name }) => name.en === "Garlic");
	expect(garlic?.measures).toEqual([
		{
			id: expect.any(String),
			name: { en: "Clove" },
			amount: { value: 5, unit: "g" },
		},
	]);
	const measureId = garlic?.measures?.[0].id;
	expect(recipe.lines.map(({ amount }) => amount)).toEqual([
		{ value: 2, measureId },
		{ value: 1, measureId },
		undefined,
	]);
	expect(recipe.tags.map(({ name }) => name)).toEqual(["Quick", "Süss"]);

	await add({ tags: ["SUSS"] });
	const tags = await member.query(api.tags.list, { workspaceId });
	expect(tags.map(({ name }) => name)).toEqual(["Quick", "Süss"]);
	expect(await ingredients()).toHaveLength(3);
});

test("a refused recipe leaves nothing behind", async () => {
	const { t, add, ingredients } = await setup();
	const photo = await t.run((ctx) => ctx.storage.store(new Blob(["no photo"])));
	await expect(add({ photo })).rejects.toThrow("photo_invalid");
	expect(await ingredients()).toEqual([]);
});

test("changes only what is sent, and clears with null", async () => {
	const { add, show, owner, workspaceId } = await setup();
	const recipeId = await add({ yield: { value: 300, unit: "ml" } });
	await owner.mutation(update, { workspaceId, recipeId, servings: 2 });
	expect(await show(recipeId)).toMatchObject({
		servings: 2,
		yield: { value: 300, unit: "ml" },
		tags: [{ name: "Quick" }],
	});
	await owner.mutation(update, {
		workspaceId,
		recipeId,
		yield: null,
		tags: [],
	});
	const recipe = await show(recipeId);
	expect(recipe).not.toHaveProperty("yield");
	expect(recipe.tags).toEqual([]);
	expect(recipe.lines).toHaveLength(1);
});

test("steps use only lines that are there", async () => {
	const { add, show, member, workspaceId } = await setup();
	const text = { en: JSON.stringify(plainToRichText("Cut it.")) };
	const use = (id: string, lineId: string) => ({ id, lineId });
	const recipeId = await add({
		lines: [
			newLine("a", "Leek"),
			newLine("b", "Garlic", {
				value: 3,
				newMeasure: { name: { en: "Clove" } },
			}),
		],
		steps: [
			{
				id: "s",
				text,
				uses: [
					use("1", "a"),
					use("2", "gone"),
					{ ...use("3", "b"), amount: { value: 1, measureId: "new" } },
				],
			},
		],
	});
	const { lines, steps } = await show(recipeId);
	expect(steps[0].uses).toEqual([
		use("1", "a"),
		{ ...use("3", "b"), amount: { ...lines[1].amount, value: 1 } },
	]);

	await member.mutation(update, {
		workspaceId,
		recipeId,
		lines: [lines[0]],
	});
	expect((await show(recipeId)).steps[0].uses).toEqual([use("1", "a")]);
});

test("outsiders can neither see nor change recipes", async () => {
	const { t, outsider, member, workspaceId, add, listArgs, show } =
		await setup();
	const recipeId = await add();
	const one = { workspaceId, recipeId };
	const [{ _id: ingredientId }] = (await show(recipeId)).ingredients;
	const [{ _id: tagId }] = await member.query(api.tags.list, { workspaceId });
	const text = { workspaceId, text: "", language: "en" } as const;

	for (const [user, code] of [
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(list, listArgs("")),
			() => user.query(get, { workspaceId, id: recipeId }),
			() => user.query(preview, { workspaceId, id: recipeId }),
			() => user.query(search, text),
			() => user.query(listWith, { workspaceId, item: { ingredientId } }),
			() => user.query(api.ingredients.listUsed, { workspaceId }),
			() => user.query(api.ingredients.match, { workspaceId, names: ["Leek"] }),
			() => user.query(api.tags.list, { workspaceId }),
			() => user.mutation(api.tags.rename, { workspaceId, tagId, name: "A" }),
			() => user.mutation(create, { workspaceId, ...soup }),
			() => user.mutation(update, { ...one, servings: 1 }),
			() => user.mutation(archive, one),
			() => user.mutation(restore, one),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
});

test("another workspace of theirs opens neither the recipe nor its parts", async () => {
	const { outsider, add, show, member, workspaceId } = await setup();
	const recipeId = await add();
	const [{ _id: ingredientId }] = (await show(recipeId)).ingredients;
	const [{ _id: tagId }] = await member.query(api.tags.list, { workspaceId });
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [elsewhere] = await outsider.query(api.workspaces.list);
	const there = { workspaceId: elsewhere._id };

	expect(await outsider.query(get, { ...there, id: recipeId })).toBeNull();
	expect(await outsider.query(preview, { ...there, id: recipeId })).toBeNull();
	expect(
		await outsider.query(listWith, { ...there, item: { ingredientId } }),
	).toEqual([]);
	for (const call of [
		() => outsider.mutation(update, { ...there, recipeId, servings: 1 }),
		() => outsider.mutation(archive, { ...there, recipeId }),
		() => outsider.mutation(restore, { ...there, recipeId }),
	]) {
		await expect(call()).rejects.toThrow("recipe_not_found");
	}
	await expect(
		outsider.mutation(create, {
			...there,
			...soup,
			lines: [{ id: "a", item: { ingredientId }, isOptional: false }],
		}),
	).rejects.toThrow("ingredient_not_found");
	await expect(
		outsider.mutation(api.tags.rename, { ...there, tagId, name: "Mine" }),
	).rejects.toThrow("tag_not_found");
});

test("sorts, filters and finds", async () => {
	const { add, titles, show, member, workspaceId } = await setup();
	const text = (words: string) =>
		JSON.stringify({
			root: {
				type: "root",
				children: [
					{
						type: "paragraph",
						children: [{ type: "text", text: words, format: 0 }],
					},
				],
			},
		});
	const soupId = await add({
		steps: [
			{ id: "1", text: { en: text("Simmer gently") }, minutes: 20 },
			{ id: "2", text: { en: text("Serve") }, kind: "rest", minutes: 5 },
		],
		extraMinutes: { prep: 10 },
	});
	await add({
		title: { en: "Apple pie", de: "Wähe" },
		lines: [newLine("a", "Apple")],
		tags: ["Sweet"],
	});
	expect(await titles()).toEqual(["Apple pie", "Leek soup"]);
	expect(await titles("", "de")).toEqual(["Lauchsuppe", "Wähe"]);
	expect(await titles("?sort=created.desc")).toEqual([
		"Apple pie",
		"Leek soup",
	]);
	expect(await titles("?totalMinutes=eq.35")).toEqual(["Leek soup"]);
	expect(await titles("?search=simmer")).toEqual(["Leek soup"]);
	expect(await titles("?search=sweet")).toEqual(["Apple pie"]);

	const used = await member.query(api.ingredients.listUsed, { workspaceId });
	expect(used.map(({ name }) => name.en)).toEqual(["Leek", "Apple"]);
	const { ingredients, tags } = await show(soupId);
	expect(await titles(`?ingredients=in.${ingredients[0]._id}`)).toEqual([
		"Leek soup",
	]);
	expect(await titles(`?tags=in.${tags[0]._id}`)).toEqual(["Leek soup"]);
});

test("finds a recipe by the new name of its ingredient or tag", async () => {
	const { add, titles, show, member, workspaceId, finishJobs } = await setup();
	const { ingredients, tags } = await show(await add());
	expect(await titles("?search=porree")).toEqual([]);
	await member.mutation(api.ingredients.update, {
		workspaceId,
		ingredientId: ingredients[0]._id,
		aliases: { de: ["Porree"] },
	});
	await finishJobs();
	expect(await titles("?search=porree")).toEqual(["Leek soup"]);

	const rename = (name: string) =>
		member.mutation(api.tags.rename, {
			workspaceId,
			tagId: tags[0]._id,
			name,
		});
	await rename("Weekday");
	await finishJobs();
	expect(await titles("?search=weekday")).toEqual(["Leek soup"]);
	expect(await titles("?search=quick")).toEqual([]);
	await add({ tags: ["Slow"] });
	await expect(rename("SLOW")).rejects.toThrow("tag_exists");
});

test("an ingredient knows its recipes, without archived ones", async () => {
	const { add, show, member, workspaceId, titles } = await setup();
	const recipeId = await add();
	const [{ _id: ingredientId }] = (await show(recipeId)).ingredients;
	const using = async () => {
		const item = { ingredientId };
		const recipes = await member.query(listWith, { workspaceId, item });
		return recipes.map(({ name }) => name.en);
	};
	expect(await using()).toEqual(["Leek soup"]);

	await member.mutation(archive, { workspaceId, recipeId });
	expect(await using()).toEqual([]);
	expect(await titles()).toEqual([]);
	expect(await titles("?archived=eq.true")).toEqual(["Leek soup"]);

	await member.mutation(restore, { workspaceId, recipeId });
	expect(await using()).toEqual(["Leek soup"]);
	await member.mutation(update, { workspaceId, recipeId, lines: [] });
	expect(await using()).toEqual([]);
});

test("matches pasted names in any language and in the plural", async () => {
	const { member, workspaceId } = await setup();
	await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Onion", de: "Zwiebel" },
		pluralName: { de: "Zwiebeln" },
		category: "produce",
	});
	await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Egg", de: "Ei" },
		category: "dairy",
	});
	const names = ["zwiebeln", "Leek", "ONIONS", "Eier", "eggs", "Oni", ""];
	const found = await member.query(api.ingredients.match, {
		workspaceId,
		names,
	});
	expect(found.map((ingredient) => ingredient?.name.en)).toEqual([
		"Onion",
		undefined,
		"Onion",
		"Egg",
		"Egg",
		undefined,
		undefined,
	]);
});
