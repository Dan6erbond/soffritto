import type { FunctionArgs } from "convex/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ingredientList } from "#/lib/lists/ingredients";
import { toListQuery } from "#/lib/lists/query";
import de from "../e2e/open-tandoor-data/de.json";
import en from "../e2e/open-tandoor-data/en.json";
import { api, internal } from "./_generated/api";
import { foodCount, linkedFoodCount } from "./lib/counts";
import {
	finishJob,
	seedWorkspace,
	serveFoods,
	setupConvex,
	signUp,
} from "./test.setup";

const {
	addAllFoods,
	addFood,
	archive,
	countNewFoods,
	create,
	get,
	hasFoods,
	list,
	suggestFoods,
	update,
} = api.ingredients;
const FOODS = Object.keys(en.food).length;

beforeEach(() => {
	vi.useFakeTimers();
	serveFoods({ en, de });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

async function setup({ withFoods = true } = {}) {
	const t = setupConvex();
	const admin = await signUp(t, "anna");
	if (withFoods) {
		await admin.mutation(api.foodImports.start, { source: "tandoor" });
		await finishJob(t);
	}
	const seed = await seedWorkspace(t);
	const { member } = seed;
	const workspaceId = seed.workspace._id;
	const add = (values: Omit<FunctionArgs<typeof create>, "workspaceId">) =>
		member.mutation(create, { workspaceId, ...values });
	const open = (id: string) => member.query(get, { workspaceId, id });
	const suggest = (text: string) =>
		member.query(suggestFoods, { workspaceId, text });
	const food = async (name: string) => {
		const [found] = await suggest(name);
		if (!found) throw new Error(`There is no ${name}`);
		return found;
	};
	const pick = (foodId: FunctionArgs<typeof addFood>["foodId"]) =>
		member.mutation(addFood, { workspaceId, foodId });
	const count = () => member.query(countNewFoods, { workspaceId });
	const addAll = async () => {
		await member.mutation(addAllFoods, { workspaceId });
		await finishJob(t);
	};
	const names = async () => {
		const { page } = await member.query(list, {
			...toListQuery(ingredientList, ingredientList.parse("")),
			workspaceId,
			language: "en",
			paginationOpts: { numItems: 100, cursor: null },
		});
		return page.map(({ name }) => name.en ?? name.de);
	};
	return {
		t,
		admin,
		...seed,
		workspaceId,
		add,
		open,
		suggest,
		food,
		pick,
		count,
		addAll,
		names,
	};
}

test("suggests foods by a name in any language, until they are used", async () => {
	const { suggest, pick } = await setup();
	const [garlic] = await suggest("knobl");
	expect(garlic).toMatchObject({
		name: { en: "Garlic", de: "Knoblauch" },
		category: "herbs_and_spices",
	});
	expect(await suggest(" ")).toEqual([]);
	await pick(garlic._id);
	expect(await suggest("knobl")).toEqual([]);
});

test("picking a food copies it once, with everything it has", async () => {
	const { food, pick, open, names } = await setup();
	const lemon = await food("Zitrone");
	const { _id, source, ...fields } = lemon;
	const ids = await Promise.all([pick(_id), pick(_id)]);
	expect(ids[0]).toBe(ids[1]);
	expect(await open(ids[0])).toMatchObject({
		...fields,
		_id: ids[0],
		foodIds: { [source]: _id },
	});
	expect(await names()).toEqual(["Lemon"]);
});

test("picking a food links the ingredient with its name, and keeps its values", async () => {
	const { add, food, pick, open, names } = await setup();
	const honey = await food("Honey");
	const id = await add({
		name: { de: "HONIG" },
		category: "other",
		nutrition: { kcal: 1 },
	});
	expect(await pick(honey._id)).toBe(id);
	expect(await open(id)).toMatchObject({
		name: { de: "HONIG" },
		category: "other",
		nutrition: { kcal: 1 },
		gramsPerMl: honey.gramsPerMl,
		foodIds: { tandoor: honey._id },
	});
	expect(await names()).toEqual(["HONIG"]);
});

test("the same word in another language is something else", async () => {
	const { add, food, pick } = await setup();
	const id = await add({ name: { de: "Honey" }, category: "other" });
	expect(await pick((await food("Honig"))._id)).not.toBe(id);
});

test("picking a food brings back its archived ingredient", async () => {
	const { member, workspaceId, food, pick, open } = await setup();
	const { _id } = await food("Honey");
	const ingredientId = await pick(_id);
	await member.mutation(archive, { workspaceId, ingredientId });
	expect(await pick(_id)).toBe(ingredientId);
	expect((await open(ingredientId))?.archivedAt).toBeUndefined();
});

test("a new ingredient takes the link, but only one can have it", async () => {
	const { member, workspaceId, add, food, open } = await setup();
	const { _id: foodId } = await food("Honey");
	const values = {
		name: { en: "My honey" },
		category: "other",
		foodId,
	} as const;
	const ingredientId = await add(values);
	expect((await open(ingredientId))?.foodIds).toEqual({ tandoor: foodId });
	await expect(add(values)).rejects.toThrow("food_already_linked");

	await member.mutation(update, {
		workspaceId,
		ingredientId,
		name: { en: "Honey" },
	});
	expect((await open(ingredientId))?.foodIds).toEqual({ tandoor: foodId });
});

test("adds all foods to a workspace that has ingredients, and nothing twice", async () => {
	const { member, workspaceId, add, food, pick, open, count, addAll, names } =
		await setup();
	const own = await add({ name: { en: "Granny's jam" }, category: "spreads" });
	const honey = await add({ name: { en: "honey" }, category: "other" });
	const ingredientId = await pick((await food("Miso"))._id);
	await member.mutation(archive, { workspaceId, ingredientId });
	expect(await count()).toBe(FOODS - 1);

	await addAll();
	expect(await count()).toBe(0);
	// Its own, and all foods without the archived one.
	const all = await names();
	expect(all).toHaveLength(FOODS);
	expect(all).toContain("honey");
	expect(all).not.toContain("Miso");
	expect((await open(own))?.foodIds).toBeUndefined();
	expect(await open(honey)).toMatchObject({
		category: "other",
		nutrition: { kcal: expect.any(Number) },
	});

	await addAll();
	expect(await names()).toEqual(all);
});

test("each workspace has its own ingredients of the foods", async () => {
	const { outsider, food, pick, names } = await setup();
	const { _id: foodId } = await food("Honey");
	const mine = await pick(foodId);
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: workspaceId }] = await outsider.query(api.workspaces.list);
	expect(await outsider.mutation(addFood, { workspaceId, foodId })).not.toBe(
		mine,
	);
	expect(await names()).toEqual(["Honey"]);
});

test("without foods there is nothing to suggest or to add", async () => {
	const { member, workspaceId, suggest, count } = await setup({
		withFoods: false,
	});
	expect(await member.query(hasFoods, { workspaceId })).toBe(false);
	expect(await suggest("Honey")).toEqual([]);
	expect(await count()).toBe(0);
});

test("outsiders can't use foods in a workspace", async () => {
	const { t, outsider, workspaceId, food } = await setup();
	const { _id: foodId } = await food("Honey");
	for (const [user, code] of [
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(suggestFoods, { workspaceId, text: "Honey" }),
			() => user.query(hasFoods, { workspaceId }),
			() => user.query(countNewFoods, { workspaceId }),
			() => user.mutation(addFood, { workspaceId, foodId }),
			() => user.mutation(addAllFoods, { workspaceId }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
});

test("a new workspace starts with the onboarding, if there are foods", async () => {
	const { owner, member, outsider, workspaceId } = await setup();
	const { completeOnboarding, list, onboardingSteps } = api.workspaces;
	const doneAt = async () =>
		(await owner.query(list))[0]?.completedOnboardingAt;
	expect(await doneAt()).toBeUndefined();
	expect(await owner.query(onboardingSteps, { workspaceId })).toEqual([
		"foods",
	]);
	for (const [user, code] of [
		[member, "not_allowed"],
		[outsider, "workspace_not_found"],
	] as const) {
		for (const call of [
			() => user.query(onboardingSteps, { workspaceId }),
			() => user.mutation(completeOnboarding, { workspaceId }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}

	await owner.mutation(completeOnboarding, { workspaceId });
	const first = await doneAt();
	expect(first).toBeTypeOf("number");
	vi.advanceTimersByTime(1000);
	await owner.mutation(completeOnboarding, { workspaceId });
	expect(await doneAt()).toBe(first);
});

test("without foods, a new workspace has no onboarding, also later", async () => {
	const { owner } = await setup({ withFoods: false });
	const [workspace] = await owner.query(api.workspaces.list);
	expect(workspace?.completedOnboardingAt).toBeTypeOf("number");
});

test("a new ingredient in a recipe gets what the foods know about its name", async () => {
	const { member, workspaceId } = await setup();
	const line = (id: string, name: { en: string } | { de: string }) => ({
		id,
		item: { newIngredient: { name, category: "other" as const } },
		isOptional: false,
	});
	const recipeId = await member.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Lemonade" },
		servings: 1,
		lines: [
			line("a", { en: "Zitrone" }),
			line("b", { en: "lemons" }),
			line("c", { de: "knoblauch" }),
		],
		steps: [],
		tags: [],
	});
	const recipe = await member.query(api.recipes.get, {
		workspaceId,
		id: recipeId,
	});
	expect(recipe?.ingredients).toMatchObject([
		// The same word can mean something else in another language.
		{ name: { en: "Zitrone" }, category: "other" },
		{ name: { en: "Lemon", de: "Zitrone" }, category: "produce" },
		{ name: { en: "Garlic" }, category: "herbs_and_spices" },
	]);
});

test("a rebuild counts nothing twice", async () => {
	const { t, count, food, pick } = await setup();
	await pick((await food("Honey"))._id);
	expect(await count()).toBe(FOODS - 1);
	for (const table of ["foods", "ingredients"] as const) {
		await t.action(internal.search.rebuild, { table });
	}
	expect(await count()).toBe(FOODS - 1);
});

test("the migrations count the records from before there were counts", async () => {
	const { t, count, food, pick, workspaceId } = await setup();
	await pick((await food("Honey"))._id);
	await t.run(async (ctx) => {
		await foodCount.clear(ctx);
		await linkedFoodCount.clear(ctx, { namespace: workspaceId });
	});
	expect(await count()).toBe(0);
	for (let run = 0; run < 2; run++) {
		await t.action(internal.migrations.runAll, {});
		expect(await count()).toBe(FOODS - 1);
	}
});

test("offers no foods while they are being imported", async () => {
	const { t, admin, count, member, workspaceId } = await setup({
		withFoods: false,
	});
	await admin.mutation(api.foodImports.start, { source: "tandoor" });
	expect(await count()).toBeNull();
	await expect(member.mutation(addAllFoods, { workspaceId })).rejects.toThrow(
		"job_running",
	);
	await finishJob(t);
	expect(await count()).toBe(FOODS);
});
