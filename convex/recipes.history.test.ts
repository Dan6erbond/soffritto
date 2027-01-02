import type { FunctionArgs } from "convex/server";
import { addDays } from "date-fns";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { errorCodeOf } from "#/lib/errors";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { finishJob, seedWorkspace, setupConvex, signIn } from "./test.setup";

const {
	archive,
	compareVersion,
	create,
	get,
	listVersions,
	restore,
	restoreVersion,
	update,
} = api.recipes;

const soup = {
	title: { en: "Leek soup" },
	servings: 4,
	lines: [
		{
			id: "a",
			item: {
				newIngredient: { name: { en: "Leek" }, category: "produce" as const },
			},
			amount: { value: 2, unit: "piece" as const },
			isOptional: false,
		},
	],
	steps: [
		{
			id: "s",
			text: { en: JSON.stringify(plainToRichText("Cut it")) },
			uses: [{ id: "u", lineId: "a" }],
		},
	],
	tags: ["Quick"],
};

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

async function setup() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const { owner, member } = seed;
	const workspaceId = seed.workspace._id;
	const recipeId = await member.mutation(create, { workspaceId, ...soup });
	const recipe = { workspaceId, recipeId };
	const change = (
		changes: Omit<FunctionArgs<typeof update>, "workspaceId" | "recipeId">,
	) => owner.mutation(update, { ...recipe, ...changes });
	const versions = async (numItems = 25, cursor: string | null = null) =>
		member.query(listVersions, {
			...recipe,
			paginationOpts: { numItems, cursor },
		});
	const events = async () =>
		(await versions()).page.map(({ author, event, changed }) => [
			author.by.username,
			event,
			changed,
		]);
	const show = async () => {
		const shown = await member.query(get, { workspaceId, id: recipeId });
		if (!shown) throw new Error("No recipe");
		return shown;
	};
	return { t, ...seed, recipe, change, versions, events, show };
}

test("every change is a version, with who made it and what changed", async () => {
	const { member, recipe, change, events, versions } = await setup();
	await change({ servings: 6, tags: ["Quick", "Winter"] });
	await member.mutation(archive, recipe);
	await member.mutation(restore, recipe);
	expect(await events()).toEqual([
		["milo", "restored", []],
		["milo", "archived", []],
		["olga", "changed", ["servings", "tagIds"]],
		["milo", "created", []],
	]);

	// The first page has to know the version that comes after its last one.
	const first = await versions(3);
	expect(first.page[2]).toMatchObject({ changed: ["servings", "tagIds"] });
	const second = await versions(3, first.continueCursor);
	expect(second.page).toMatchObject([{ event: "created" }]);
});

test("a change that people don't see is no version", async () => {
	const { t, member, recipe, change, events, show } = await setup();
	await change({ servings: 4 });
	const { ingredients } = await show();
	await member.mutation(api.ingredients.update, {
		workspaceId: recipe.workspaceId,
		ingredientId: ingredients[0]._id,
		name: { en: "Big leek" },
	});
	await finishJob(t);
	expect(await events()).toHaveLength(1);
});

test("a version shows next to the one before it", async () => {
	const { member, recipe, change, versions } = await setup();
	await change({ title: { en: "Soup" } });
	const { page } = await versions();
	const compare = (version: number) =>
		member.query(compareVersion, { ...recipe, version });
	expect(await compare(page[0].id)).toMatchObject({
		isCurrent: true,
		before: { title: { en: "Leek soup" } },
		after: { title: { en: "Soup" }, ingredients: [{ name: { en: "Leek" } }] },
	});
	const oldest = await compare(page[1].id);
	expect(oldest).toMatchObject({ isCurrent: false, event: "created" });
	expect(oldest?.before).toBeUndefined();
	expect(await compare(page[1].id - 1)).toBeNull();
});

test("restoring a version is one more change", async () => {
	const { member, recipe, change, versions, events, show } = await setup();
	const before = await show();
	await change({
		title: { en: "Stew" },
		yield: { value: 1, unit: "l" },
		lines: [],
		steps: [],
		tags: [],
	});
	const { page } = await versions();
	await member.mutation(restoreVersion, { ...recipe, version: page[1].id });

	const after = await show();
	for (const field of ["title", "yield", "lines", "steps", "tags"] as const) {
		expect(after[field]).toEqual(before[field]);
	}
	const [[who, event, changed]] = await events();
	expect([who, event]).toEqual(["milo", "changed"]);
	expect([...(changed as string[])].sort()).toEqual([
		"lines",
		"steps",
		"tagIds",
		"title",
		"yield",
	]);
	expect(await events()).toHaveLength(3);
});

test("an old photo comes back until it's deleted", async () => {
	const { t, member, recipe, change, versions, show } = await setup();
	const upload = () =>
		t.run((ctx) =>
			ctx.storage.store(new Blob(["photo"], { type: "image/webp" })),
		);
	await change({ photo: await upload() });
	const first = (await show()).photoId;
	await change({ photo: await upload() });
	const second = (await show()).photoId;
	const [, { id: version }] = (await versions()).page;
	await member.mutation(restoreVersion, { ...recipe, version });
	expect(await show()).toMatchObject({
		photoId: first,
		photoUrl: expect.any(String),
	});

	const [, { id: withSecond }] = (await versions()).page;
	vi.setSystemTime(addDays(Date.now(), 31));
	await t.mutation(internal.files.deleteRemoved, {});
	const later = await signIn(t, "milo");
	await later.mutation(restoreVersion, { ...recipe, version: withSecond });
	expect(second).not.toBe(first);
	const { workspaceId, recipeId: id } = recipe;
	const shown = await later.query(get, { workspaceId, id });
	expect(shown?.photoId).toBe(first);
});

test("a version is refused if the recipe would contain itself", async () => {
	const { member, recipe, change, versions } = await setup();
	const { workspaceId, recipeId } = recipe;
	const lineOf = (id: Id<"recipes">) => ({
		id: "r",
		item: { recipeId: id },
		isOptional: false,
	});
	const stock = await member.mutation(create, {
		...soup,
		workspaceId,
		title: { en: "Stock" },
	});
	await change({ lines: [lineOf(stock)] });
	await change({ lines: [] });
	await member.mutation(update, {
		workspaceId,
		recipeId: stock,
		lines: [lineOf(recipeId)],
	});
	const { page } = await versions();
	const refused = member.mutation(restoreVersion, {
		...recipe,
		version: page[1].id,
	});
	expect(await refused.catch(errorCodeOf)).toBe("recipe_in_itself");
});

test("a history is only for members, and only for its own recipe", async () => {
	const { member, outsider, recipe, versions } = await setup();
	const [{ id: version }] = (await versions()).page;
	const paginationOpts = { numItems: 25, cursor: null };
	const refusals = [
		outsider.query(listVersions, { ...recipe, paginationOpts }),
		outsider.query(compareVersion, { ...recipe, version }),
		outsider.mutation(restoreVersion, { ...recipe, version }),
	];
	for (const refusal of refusals) {
		expect(await refusal.catch(errorCodeOf)).toBe("workspace_not_found");
	}
	const unknown = member.query(listVersions, {
		...recipe,
		recipeId: "gone",
		paginationOpts,
	});
	expect(await unknown.catch(errorCodeOf)).toBe("recipe_not_found");
	const wrong = { ...recipe, version: version + 1 };
	const missing = member.mutation(restoreVersion, wrong);
	expect(await missing.catch(errorCodeOf)).toBe("version_not_found");
});
