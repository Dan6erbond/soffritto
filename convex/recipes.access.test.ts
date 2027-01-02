import type { FunctionArgs } from "convex/server";
import { round } from "es-toolkit";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toListQuery } from "#/lib/lists/query";
import { recipeList } from "#/lib/lists/recipes";
import type { Language } from "#/lib/schemas/common/localized";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { resolveLines } from "./lib/recipe_contents";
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

const recipeLine = (
	recipeId: Id<"recipes">,
	amount?: NewLine["amount"],
): NewLine => ({ id: recipeId, item: { recipeId }, amount, isOptional: false });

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
	const firstOffers = {
		workspaceId,
		text: "",
		paginationOpts: { numItems: 25, cursor: null },
	};
	const ingredients = async (onlyInRecipes = false) => {
		const args = { ...firstOffers, language: "en" as const, onlyInRecipes };
		return (await member.query(api.ingredients.search, args)).page;
	};
	const tagsFor = async (text = "") =>
		(await member.query(api.tags.search, { ...firstOffers, text })).page;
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
		firstOffers,
		ingredients,
		tagsFor,
		finishJobs,
	};
}

test("creates what is new along with the recipe, and each only once", async () => {
	const { add, show, ingredients, tagsFor } = await setup();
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
	const tags = await tagsFor();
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
	const {
		t,
		outsider,
		workspaceId,
		add,
		listArgs,
		show,
		firstOffers,
		tagsFor,
	} = await setup();
	const recipeId = await add();
	const one = { workspaceId, recipeId };
	const [{ _id: ingredientId }] = (await show(recipeId)).ingredients;
	const [{ _id: tagId }] = await tagsFor();

	for (const [user, code] of [
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(list, listArgs("")),
			() => user.query(get, { workspaceId, id: recipeId }),
			() => user.query(preview, { workspaceId, id: recipeId }),
			() => user.query(search, { ...firstOffers, language: "en" }),
			() => user.query(listWith, { workspaceId, item: { ingredientId } }),
			() => user.query(api.recipes.match, { workspaceId, names: ["A"] }),
			() => user.query(api.ingredients.getPicked, { workspaceId, ids: [] }),
			() => user.query(api.ingredients.match, { workspaceId, names: ["Leek"] }),
			() => user.query(api.tags.list, { workspaceId }),
			() => user.query(api.tags.search, firstOffers),
			() => user.query(api.tags.getPicked, { workspaceId, ids: [] }),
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
	const { outsider, add, show, tagsFor } = await setup();
	const recipeId = await add();
	const [{ _id: ingredientId }] = (await show(recipeId)).ingredients;
	const [{ _id: tagId }] = await tagsFor();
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
		outsider.mutation(create, {
			...there,
			...soup,
			lines: [{ id: "a", item: { recipeId }, isOptional: false }],
		}),
	).rejects.toThrow("recipe_not_found");
	await expect(
		outsider.mutation(api.tags.rename, { ...there, tagId, name: "Mine" }),
	).rejects.toThrow("tag_not_found");
	const { getPicked } = api.ingredients;
	expect(
		await outsider.query(getPicked, { ...there, ids: [ingredientId] }),
	).toEqual([]);
	expect(
		await outsider.query(api.tags.getPicked, { ...there, ids: [tagId, "?"] }),
	).toEqual([]);
});

test("sorts, filters and finds", async () => {
	const { add, titles, show, ingredients, member, workspaceId } = await setup();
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
	expect(await titles("?activeMinutes=eq.30")).toEqual(["Leek soup"]);
	expect(await titles("?search=simmer")).toEqual(["Leek soup"]);
	expect(await titles("?search=sweet")).toEqual(["Apple pie"]);

	await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Unused" },
		category: "other",
	});
	const inRecipes = await ingredients(true);
	expect(inRecipes.map(({ name }) => name.en)).toEqual(["Apple", "Leek"]);
	const { ingredients: used, tags } = await show(soupId);
	expect(await titles(`?ingredients=in.${used[0]._id}`)).toEqual(["Leek soup"]);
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

test("refuses a recipe that would contain itself, and names those in between", async () => {
	const { add, member, workspaceId } = await setup();
	const named = (en: string, lines: NewLine[] = []) =>
		add({ title: { en }, lines });
	const butter = await named("Clarified butter");
	const sauce = await named("Hollandaise", [recipeLine(butter)]);
	const eggs = await named("Eggs Benedict", [recipeLine(sauce)]);
	const put = (recipeId: Id<"recipes">, into: Id<"recipes">) =>
		member.mutation(update, {
			workspaceId,
			recipeId: into,
			lines: [recipeLine(recipeId)],
		});
	const refusal = (...names: string[]) => ({
		data: { code: "recipe_in_itself", names: names.map((en) => ({ en })) },
	});

	await expect(put(butter, butter)).rejects.toMatchObject(refusal());
	await expect(put(sauce, butter)).rejects.toMatchObject(
		refusal("Hollandaise"),
	);
	await expect(put(eggs, butter)).rejects.toMatchObject(
		refusal("Eggs Benedict", "Hollandaise"),
	);
	// It can come back, so it still counts.
	await member.mutation(archive, { workspaceId, recipeId: sauce });
	await expect(put(eggs, butter)).rejects.toThrow("recipe_in_itself");
	await member.mutation(update, { workspaceId, recipeId: sauce, lines: [] });
	await put(eggs, butter);
});

test("a recipe shows and finds those in it, also archived ones", async () => {
	const { add, show, member, workspaceId, titles, finishJobs } = await setup();
	const recipeId = await add({
		title: { en: "Hollandaise" },
		yield: { value: 400, unit: "ml" },
	});
	const eggs = await add({
		title: { en: "Eggs Benedict" },
		lines: [recipeLine(recipeId, { value: 200, unit: "ml" })],
	});
	expect(await titles("?search=hollandaise")).toEqual([
		"Hollandaise",
		"Eggs Benedict",
	]);
	const used = await member.query(listWith, {
		workspaceId,
		item: { recipeId },
	});
	expect(used.map(({ _id }) => _id)).toEqual([eggs]);

	await member.mutation(update, {
		workspaceId,
		recipeId,
		title: { en: "Butter sauce" },
	});
	await member.mutation(archive, { workspaceId, recipeId });
	await finishJobs();
	expect(await titles("?search=butter")).toEqual(["Eggs Benedict"]);
	expect((await show(eggs)).recipes).toEqual([
		{
			_id: recipeId,
			name: { en: "Butter sauce" },
			servings: 4,
			yield: { value: 400, unit: "ml" },
		},
	]);
});

test("a typed title finds its recipe in any language", async () => {
	const { add, member, workspaceId } = await setup();
	const recipeId = await add();
	const match = () =>
		member.query(api.recipes.match, {
			workspaceId,
			names: ["LAUCHSUPPE", " leek soup", "Leek", ""],
		});
	const ids = async () => (await match()).map((recipe) => recipe?._id ?? null);
	expect(await ids()).toEqual([recipeId, recipeId, null, null]);
	await member.mutation(archive, { workspaceId, recipeId });
	expect(await ids()).toEqual([null, null, null, null]);
});

test("follows recipes down to their ingredients", async () => {
	const { t, add } = await setup();
	const grams = (value: number) => ({ value, unit: "g" }) as const;
	const butter = await add({
		title: { en: "Clarified butter" },
		yield: { value: 0.5, unit: "kg" },
		lines: [newLine("a", "Butter", grams(600)), newLine("b", "Salt")],
	});
	const sauce = await add({
		title: { en: "Hollandaise" },
		servings: 4,
		yield: { value: 400, unit: "ml" },
		lines: [
			recipeLine(butter, grams(250)),
			newLine("a", "Egg", { value: 4, unit: "piece" }),
		],
	});
	const resolved = async (amount?: NewLine["amount"]) => {
		const id = await add({
			title: { en: "Eggs Benedict" },
			lines: [recipeLine(sauce, amount)],
		});
		return t.run(async (ctx) => {
			const recipe = await ctx.db.get("recipes", id);
			const { lines, unclear } = await resolveLines(
				ctx,
				recipe ?? { lines: [] },
				"metric",
			);
			return {
				lines: lines.map(({ ingredient: { name }, amount }) => [
					name.en,
					amount ? round(amount.value, 6) : null,
				]),
				unclear: unclear.map(({ title }) => title.en),
			};
		});
	};
	const half = {
		lines: [
			["Butter", 150],
			["Salt", null],
			["Egg", 2],
		],
		unclear: [],
	};
	expect(await resolved({ value: 2, measureId: "portion" })).toEqual(half);
	expect(await resolved({ value: 2, unit: "dl" })).toEqual(half);
	// Nobody knows what 200 ml of it weigh, or how much "some" is.
	const unclear = { lines: [], unclear: ["Hollandaise"] };
	expect(await resolved(grams(200))).toEqual(unclear);
	expect(await resolved()).toEqual(unclear);
});

test("counts the nutrition of a portion, also through other recipes", async () => {
	const { add, show, member, workspaceId } = await setup();
	const grams = (value: number) => ({ value, unit: "g" }) as const;
	const ingredientId = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Butter" },
		category: "dairy",
		nutrition: { kcal: 740, protein: 1, fat: 82, carbs: 1 },
	});
	const butter = { item: { ingredientId }, isOptional: false };
	const sauce = await add({
		servings: 4,
		lines: [{ ...butter, id: "a", amount: grams(200) }],
	});
	const eggs = await show(
		await add({
			servings: 2,
			lines: [
				recipeLine(sauce, { value: 2, measureId: "portion" }),
				newLine("b", "Muffin", grams(100)),
			],
		}),
	);
	expect(eggs.nutrition).toEqual({
		perPortion: { kcal: 370, protein: 0.5, fat: 41, carbs: 0.5 },
		gaps: [
			{ kind: "ingredient", id: eggs.ingredients[0]._id, reason: "nutrition" },
		],
	});
	const { nutrition } = await show(
		await add({ lines: [recipeLine(sauce, grams(200))] }),
	);
	expect(nutrition).toEqual({
		perPortion: {},
		gaps: [{ kind: "recipe", id: sauce, reason: "recipe" }],
	});
});
