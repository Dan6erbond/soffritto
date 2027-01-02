import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { expect, test } from "vitest";
import { ingredientList } from "#/lib/lists/ingredients";
import { toListQuery } from "#/lib/lists/query";
import type { Language } from "#/lib/schemas/common/localized";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex } from "./test.setup";

const { archive, create, find, get, list, preview, restore, search, update } =
	api.ingredients;
type NewIngredient = Omit<FunctionArgs<typeof create>, "workspaceId">;

const leek: NewIngredient = {
	name: { en: "Leek", de: "Lauch" },
	aliases: { de: ["Porree"] },
	category: "produce",
	nutrition: { kcal: 61 },
};

async function setup() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	const add = (values: NewIngredient) =>
		seed.member.mutation(create, { workspaceId, ...values });
	const listArgs = (address: string, language: Language) => ({
		...toListQuery(ingredientList, ingredientList.parse(address)),
		workspaceId,
		language,
		paginationOpts: { numItems: 25, cursor: null },
	});
	const names = async (address = "", language: Language = "en") => {
		const { page } = await seed.member.query(list, listArgs(address, language));
		return page.map(({ name }) => name[language] ?? Object.values(name)[0]);
	};
	return { t, ...seed, workspaceId, add, listArgs, names };
}

test("every member adds and changes ingredients", async () => {
	const { owner, member, workspaceId, add } = await setup();
	const id = await add(leek);
	await owner.mutation(update, {
		workspaceId,
		ingredientId: id,
		name: { de: "Lauch" },
		nutrition: null,
	});
	const changed = await member.query(get, { workspaceId, id });
	expect(changed).toEqual({
		_id: id,
		name: { de: "Lauch" },
		aliases: leek.aliases,
		category: "produce",
		created: {
			by: { id: expect.any(String), username: "milo" },
			at: expect.any(Number),
		},
		updated: {
			by: { id: expect.any(String), username: "olga" },
			at: expect.any(Number),
		},
	});
});

test("outsiders can neither see nor change ingredients", async () => {
	const { t, outsider, workspaceId, add, listArgs } = await setup();
	const ingredientId = await add(leek);
	const one = { workspaceId, ingredientId };

	for (const [user, code] of [
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(list, listArgs("", "en")),
			() => user.query(get, { workspaceId, id: ingredientId }),
			() => user.query(find, { workspaceId, names: ["Leek"] }),
			() => user.query(preview, { workspaceId, id: ingredientId }),
			() =>
				user.query(search, {
					workspaceId,
					text: "",
					language: "en",
					paginationOpts: { numItems: 25, cursor: null },
				}),
			() => user.mutation(create, { workspaceId, ...leek }),
			() => user.mutation(update, { ...one, category: "other" }),
			() => user.mutation(archive, one),
			() => user.mutation(restore, one),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
});

test("another workspace of theirs doesn't open an ingredient", async () => {
	const { outsider, add } = await setup();
	const ingredientId = await add(leek);
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: workspaceId }] = await outsider.query(api.workspaces.list);

	const id = ingredientId;
	expect(await outsider.query(get, { workspaceId, id })).toBeNull();
	expect(
		await outsider.query(find, { workspaceId, names: ["Leek"] }),
	).toBeNull();
	for (const call of [
		() =>
			outsider.mutation(update, {
				workspaceId,
				ingredientId,
				category: "other",
			}),
		() => outsider.mutation(archive, { workspaceId, ingredientId }),
		() => outsider.mutation(restore, { workspaceId, ingredientId }),
	]) {
		await expect(call()).rejects.toThrow("ingredient_not_found");
	}
});

test("an address that is no id finds nothing", async () => {
	const { member, workspaceId } = await setup();
	expect(await member.query(get, { workspaceId, id: "soup" })).toBeNull();
});

test("sorts by the name that the reader sees", async () => {
	const { add, names } = await setup();
	await add({ name: { en: "Zucchini", de: "Äpfel" }, category: "produce" });
	await add({ name: { en: "Butter" }, category: "dairy" });
	await add({ name: { en: "Apple", de: "Zimt" }, category: "other" });
	expect(await names("", "en")).toEqual(["Apple", "Butter", "Zucchini"]);
	expect(await names("", "de")).toEqual(["Äpfel", "Butter", "Zimt"]);
	expect(await names("?sort=created.desc")).toEqual([
		"Apple",
		"Butter",
		"Zucchini",
	]);
});

test("a renamed ingredient moves to its new place", async () => {
	const { member, workspaceId, add, names } = await setup();
	const ingredientId = await add({
		name: { en: "Aubergine" },
		category: "other",
	});
	await add({ name: { en: "Butter" }, category: "dairy" });
	const name = { en: "Eggplant" };
	await member.mutation(update, { workspaceId, ingredientId, name });
	expect(await names()).toEqual(["Butter", "Eggplant"]);
	expect(await names("?sort=updated.desc")).toEqual(["Eggplant", "Butter"]);
});

test("finds and filters", async () => {
	const { add, names } = await setup();
	await add(leek);
	await add({ name: { en: "Milk" }, category: "dairy" });
	expect(await names("?search=porree")).toEqual(["Leek"]);
	expect(await names("?category=in.dairy")).toEqual(["Milk"]);
	expect(await names("?withoutNutrition=eq.true")).toEqual(["Milk"]);
});

test("an archived ingredient shows only when someone asks for it", async () => {
	const { t, owner, member, workspaceId, add, names } = await setup();
	const ingredientId = await add(leek);
	await add({ name: { en: "Milk" }, category: "dairy" });
	await member.mutation(archive, { workspaceId, ingredientId });
	expect(await names()).toEqual(["Milk"]);
	expect(await names("?search=leek")).toEqual([]);
	expect(await names("?archived=eq.true")).toEqual(["Leek"]);
	expect(await names("?search=leek&archived=eq.true")).toEqual(["Leek"]);
	expect(await names("?search=milk&archived=eq.true")).toEqual([]);
	expect(await names("?archived=eq.false")).toEqual(["Milk"]);
	expect(
		await names("?archived=eq.true&category=in.dairy&joinOperator=or"),
	).toEqual(["Milk", "Leek"]);
	const opened = await member.query(get, { workspaceId, id: ingredientId });
	expect(opened?.archivedAt).toBeTypeOf("number");

	const stored = () => t.run((ctx) => ctx.db.get(ingredientId));
	const { id } = await member.query(api.users.me);
	expect(await stored()).toMatchObject({ archivedBy: id, updatedBy: id });

	await owner.mutation(restore, { workspaceId, ingredientId });
	expect(await names()).toEqual(["Leek", "Milk"]);
	expect(await stored()).not.toHaveProperty("archivedBy");
	expect(await stored()).not.toHaveProperty("archivedAt");
	expect((await stored())?.updatedBy).not.toBe(id);
});

test("tells when a name is taken, in any language", async () => {
	const { member, workspaceId, add } = await setup();
	const _id = await add(leek);
	const look = (...names: string[]) =>
		member.query(find, { workspaceId, names });
	expect(await look("", " PORREE ")).toEqual({ _id, name: leek.name });
	expect(await look("Lau")).toBeNull();
	expect(await look("Leek soup")).toBeNull();
	expect(
		await member.query(find, { workspaceId, names: ["Leek"], except: _id }),
	).toBeNull();
});

test("a picker offers the best matches, but no archived ones", async () => {
	const { member, workspaceId, add } = await setup();
	const offered = async (text: string, language: Language = "en") => {
		const { page } = await member.query(search, {
			workspaceId,
			text,
			language,
			paginationOpts: { numItems: 25, cursor: null },
		});
		return page.map(({ name }) => name[language]);
	};
	await add({ name: { en: "Potato", de: "Kartoffel" }, category: "produce" });
	const ingredientId = await add(leek);

	expect(await offered("")).toEqual(["Leek", "Potato"]);
	expect(await offered("", "de")).toEqual(["Kartoffel", "Lauch"]);
	expect(await offered("porr")).toEqual(["Leek"]);

	await member.mutation(archive, { workspaceId, ingredientId });
	expect(await offered("leek")).toEqual([]);
	const shown = await member.query(preview, { workspaceId, id: ingredientId });
	expect(shown).toMatchObject({ name: leek.name, nutrition: leek.nutrition });
	expect(shown?.archivedAt).toBeDefined();
	expect(await member.query(preview, { workspaceId, id: "gone" })).toBeNull();
});

test("a picker gets every match page by page, with the exact name first", async () => {
	const { member, workspaceId, add } = await setup();
	const all = ["Salt flakes", "Salt cod", "Salt pork", "Salt", "Salt lemon"];
	for (const en of all) await add({ name: { en }, category: "other" });

	for (const text of ["", "SALT"]) {
		const pages: (string | undefined)[][] = [];
		let cursor: string | null = null;
		let isDone = false;
		while (!isDone) {
			const found: FunctionReturnType<typeof search> = await member.query(
				search,
				{
					workspaceId,
					text,
					language: "en",
					paginationOpts: { numItems: 2, cursor },
				},
			);
			pages.push(found.page.map(({ name }) => name.en));
			cursor = found.continueCursor;
			isDone = found.isDone;
		}
		expect(pages.length).toBeGreaterThan(2);
		expect(pages[0][0]).toBe("Salt");
		expect(pages.flat().sort()).toEqual([...all].sort());
	}
});

test("an ingredient comes from another one, but never from itself", async () => {
	const { outsider, member, workspaceId, add } = await setup();
	const lemon = await add({ name: { en: "Lemon" }, category: "produce" });
	const juice = await add({
		name: { en: "Lemon juice" },
		category: "produce",
		partOf: { ingredientId: lemon, gramsPerWhole: 47 },
	});
	const partOf = (ingredientId: typeof lemon, whole: typeof lemon) =>
		member.mutation(update, {
			workspaceId,
			ingredientId,
			partOf: { ingredientId: whole },
		});

	await expect(partOf(lemon, lemon)).rejects.toThrow("part_of_itself");
	await expect(partOf(lemon, juice)).rejects.toThrow("part_of_itself");

	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: elsewhere }] = await outsider.query(api.workspaces.list);
	const foreign = await outsider.mutation(create, {
		workspaceId: elsewhere,
		...leek,
	});
	await expect(partOf(lemon, foreign)).rejects.toThrow("ingredient_not_found");
});

test("measures that lead back to themselves are refused", async () => {
	const { member, workspaceId, add } = await setup();
	const measure = (id: string, measureId: string) => ({
		id,
		name: { en: id },
		amount: { value: 2, measureId },
	});
	const id = await add({
		...leek,
		measures: [{ id: "stalk", name: { en: "Stalk" } }],
	});
	const measures = [measure("a", "b"), measure("b", "a")];
	await expect(add({ ...leek, measures })).rejects.toThrow("measure_circular");
	await expect(
		member.mutation(update, { workspaceId, ingredientId: id, measures }),
	).rejects.toThrow("measure_circular");
});
