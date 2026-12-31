import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IMPORT_TIMEOUT } from "#/lib/food-imports";
import { foodList } from "#/lib/lists/foods";
import { toListQuery } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import de from "../e2e/open-tandoor-data/de.json";
import en from "../e2e/open-tandoor-data/en.json";
import { api } from "./_generated/api";
import { setupConvex, signUp } from "./test.setup";

const { listSources, start } = api.foodImports;
const source = "tandoor";
const FOODS = Object.keys(en.food).length;

type Files = Record<Language, typeof en | typeof de>;

/** Answers downloads with these files. An error stands for a server that is down. */
function serve(files: Files | "error") {
	vi.stubGlobal("fetch", async (url: string) => {
		if (files === "error") return new Response("", { status: 503 });
		return Response.json(files[url.endsWith("/de.json") ? "de" : "en"]);
	});
}

beforeEach(() => {
	vi.useFakeTimers();
	serve({ en, de });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

async function setup() {
	const t = setupConvex();
	const admin = await signUp(t, "anna");
	const runImport = async () => {
		await admin.mutation(start, { source });
		vi.advanceTimersByTime(1);
		await t.finishInProgressScheduledFunctions();
		return status();
	};
	const status = async () => (await admin.query(listSources))[0];
	const list = async (address = "", language: Language = "en") => {
		const { page } = await admin.query(api.foods.list, {
			...toListQuery(foodList, foodList.parse(address)),
			language,
			paginationOpts: { numItems: 100, cursor: null },
		});
		return page;
	};
	const find = async (name: string) => {
		const food = (await list()).find((food) => food.name.en === name);
		if (!food) throw new Error(`There is no ${name}`);
		return admin.query(api.foods.get, { foodId: food._id });
	};
	return { t, admin, runImport, status, list, find };
}

test("brings every food, in every language", async () => {
	const { runImport, list, find } = await setup();
	expect(await runImport()).toMatchObject({
		latest: { total: FOODS, added: FOODS, updated: 0 },
		latestFinished: { finishedAt: expect.any(Number) },
	});
	expect(await list()).toHaveLength(FOODS);
	expect(await find("Lemon")).toMatchObject({
		source,
		name: { en: "Lemon", de: "Zitrone" },
		pluralName: { en: "Lemons" },
		category: "produce",
		nutrition: { kcal: 29, protein: 1.1, fat: 0.3, carbs: 9.32 },
		measures: [
			{
				id: "piece",
				name: { en: "Piece", de: "Stück" },
				amount: { value: 65, unit: "g" },
			},
		],
	});
});

test("reads weights in either direction", async () => {
	const { runImport, find } = await setup();
	await runImport();
	// "1 cup is 105 g", "80 g are a quarter of a cup" and "4 oz are 8 tbsp"
	expect((await find("Cheddar Cheese"))?.gramsPerMl).toBeCloseTo(
		105 / 236.6,
		2,
	);
	expect((await find("Tahini"))?.gramsPerMl).toBeCloseTo(80 / 59.15, 2);
	expect((await find("Butter Unsalted"))?.gramsPerMl).toBeCloseTo(
		113.4 / 118.3,
		2,
	);
});

test("turns nutrition into values for 100 g, and leaves out impossible ones", async () => {
	const { runImport, find } = await setup();
	await runImport();
	// Given for 75 g, and for a teaspoon of 4.6 g.
	expect((await find("Asparagus white"))?.nutrition?.kcal).toBe(22.67);
	expect((await find("Baking Powder"))?.nutrition?.kcal).toBeCloseTo(52.2, 0);
	// Given as 125 g in 100 g.
	expect((await find("Cinnamon"))?.nutrition).toEqual({
		kcal: 0,
		protein: 0,
		fat: 0,
	});
});

test("importing twice changes nothing", async () => {
	const { runImport, list } = await setup();
	await runImport();
	const before = await list();
	vi.advanceTimersByTime(1000);
	expect(await runImport()).toMatchObject({
		latest: { total: FOODS, added: 0, updated: 0 },
	});
	expect(await list()).toEqual(before);
});

test("brings changes, and keeps foods that the source has dropped", async () => {
	const { runImport, list, find } = await setup();
	await runImport();

	const changed = structuredClone(en);
	const { "food-lemon-raw": lemon, "food-honey": honey } = changed.food;
	lemon.store_category = "category-from-the-future";
	lemon.properties.type_values = [];
	honey.name = "Blossom honey";
	delete (changed.food as Partial<typeof changed.food>)["food-salt"];
	serve({ en: changed, de });

	expect(await runImport()).toMatchObject({
		latest: { total: FOODS - 1, added: 0, updated: 2 },
	});
	expect(await list()).toHaveLength(FOODS);
	const updated = await find("Lemon");
	expect(updated?.category).toBe("other");
	expect(updated).not.toHaveProperty("nutrition");
	// The search and the order follow the new name.
	expect(await list("?search=blossom")).toHaveLength(1);
});

test("a failed download is shown, and doesn't block the next import", async () => {
	const { runImport, list } = await setup();
	await runImport();
	const logged = vi.spyOn(console, "error").mockImplementation(() => {});
	serve("error");
	expect(await runImport()).toMatchObject({
		latest: { failedAt: expect.any(Number), total: 0 },
		latestFinished: { total: FOODS },
	});
	logged.mockRestore();
	expect(await list()).toHaveLength(FOODS);

	serve({ en, de });
	expect((await runImport()).latest).toHaveProperty("finishedAt");
});

test("a second import waits until the first is over or has broken off", async () => {
	const { admin, status } = await setup();
	// A download that never ends.
	vi.stubGlobal("fetch", () => new Promise(() => {}));
	await admin.mutation(start, { source });
	await expect(admin.mutation(start, { source })).rejects.toThrow(
		"food_import_running",
	);

	vi.advanceTimersByTime(IMPORT_TIMEOUT);
	await vi.waitFor(async () =>
		expect((await status()).latest).toHaveProperty("failedAt"),
	);
	await admin.mutation(start, { source });
});

test("sorts by the name in the reader's language", async () => {
	const { runImport, list } = await setup();
	await runImport();
	for (const language of ["en", "de"] as const) {
		const names = (await list("", language)).map(({ name }) => name[language]);
		expect(names).toEqual(
			[...names].sort((a = "", b = "") => a.localeCompare(b, language)),
		);
	}
	expect((await list("?sort=name.desc")).at(0)?.name.en).toBe(
		(await list()).at(-1)?.name.en,
	);
});

test("filters by category and by missing nutrition, and searches every language", async () => {
	const { runImport, list } = await setup();
	await runImport();
	const names = async (address: string) =>
		(await list(address)).map(({ name }) => name.en);
	expect(await names("?category=inArray.cheese")).toEqual(["Fontina"]);
	expect(await names("?search=zitrone")).toContain("Lemon");
	const withoutCalories = await list("?kcal=isEmpty");
	expect(withoutCalories.length).toBeGreaterThan(0);
	expect(
		withoutCalories.every(({ nutrition }) => nutrition?.kcal === undefined),
	).toBe(true);
});

test("only admins see or import foods", async () => {
	const { t, find, runImport } = await setup();
	await runImport();
	const foodId = (await find("Lemon"))?._id;
	if (!foodId) throw new Error("There is no lemon");
	const ben = await signUp(t, "ben");
	const args = {
		...toListQuery(foodList, foodList.parse("")),
		language: "en" as const,
		paginationOpts: { numItems: 25, cursor: null },
	};
	for (const [user, code] of [
		[ben, "not_admin"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(api.foods.list, args),
			() => user.query(api.foods.get, { foodId }),
			() => user.query(listSources),
			() => user.mutation(start, { source }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
});
