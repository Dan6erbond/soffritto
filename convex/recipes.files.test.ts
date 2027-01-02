import { addDays } from "date-fns";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AttachedFile } from "#/lib/schemas/file";
import { MAX_FILE_BYTES } from "#/lib/schemas/file";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { seedWorkspace, setupConvex, signIn } from "./test.setup";

const { create, get, listVersions, restoreVersion, update } = api.recipes;
const soup = {
	title: { en: "Soup" },
	servings: 4,
	lines: [],
	steps: [],
	tags: [],
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function setup() {
	const t = setupConvex();
	const { workspace, member } = await seedWorkspace(t);
	const workspaceId = workspace._id;
	let uploads = 0;
	const upload = async (name: string, type = "application/pdf", size = 3) => ({
		storageId: await t.run((ctx) =>
			ctx.storage.store(
				new Blob([new Uint8Array(size).fill(++uploads)], { type }),
			),
		),
		name,
	});
	const add = (sourceFiles?: AttachedFile[]) =>
		member.mutation(create, { workspaceId, ...soup, sourceFiles });
	const change = (
		recipeId: Id<"recipes">,
		sourceFiles: AttachedFile[] | null,
	) => member.mutation(update, { workspaceId, recipeId, sourceFiles });
	const filesOf = async (id: Id<"recipes">) =>
		(await member.query(get, { workspaceId, id }))?.sourceFiles ?? [];
	const namesOf = async (id: Id<"recipes">) =>
		(await filesOf(id)).map(({ name }) => name);
	return { t, member, workspaceId, upload, add, change, filesOf, namesOf };
}

test("a recipe keeps the photos and PDFs it's from, in their order", async () => {
	const { upload, add, change, filesOf, namesOf } = await setup();
	const id = await add([
		await upload("page.pdf"),
		await upload("card.jpg", "image/jpeg"),
	]);
	const [page, card] = await filesOf(id);
	expect(page).toMatchObject({
		name: "page.pdf",
		contentType: "application/pdf",
		url: expect.stringContaining("http"),
	});

	await change(id, [{ fileId: card._id }, await upload("back.pdf")]);
	expect(await namesOf(id)).toEqual(["card.jpg", "back.pdf"]);
	await change(id, null);
	expect(await namesOf(id)).toEqual([]);
});

test("a file of another recipe can't be taken", async () => {
	const { upload, add, change, filesOf, namesOf } = await setup();
	const [{ _id: fileId }] = await filesOf(await add([await upload("a.pdf")]));
	const other = await add();
	await change(other, [{ fileId }]);
	expect(await namesOf(other)).toEqual([]);
});

test.each([
	["a web page", "text/html", 3],
	["a PDF that is too large", "application/pdf", MAX_FILE_BYTES + 1],
])("refuses %s", async (_, type, size) => {
	const { upload, add } = await setup();
	const file = await upload("file", type, size);
	await expect(add([file])).rejects.toThrow("file_invalid");
});

test("a PDF is no photo of a recipe", async () => {
	const { member, workspaceId, upload } = await setup();
	const { storageId: photo } = await upload("page.pdf");
	await expect(
		member.mutation(create, { workspaceId, ...soup, photo }),
	).rejects.toThrow("photo_invalid");
});

test("an old version brings its files back until they're deleted", async () => {
	const { t, member, workspaceId, upload, add, change, namesOf } =
		await setup();
	const recipeId = await add([await upload("page.pdf")]);
	await change(recipeId, null);
	const versions = await member.query(listVersions, {
		workspaceId,
		recipeId,
		paginationOpts: { numItems: 10, cursor: null },
	});
	const [, { id: version }] = versions.page;
	await member.mutation(restoreVersion, { workspaceId, recipeId, version });
	expect(await namesOf(recipeId)).toEqual(["page.pdf"]);

	await change(recipeId, null);
	vi.setSystemTime(addDays(Date.now(), 31));
	await t.mutation(internal.files.deleteRemoved, {});
	const later = await signIn(t, "milo");
	await later.mutation(restoreVersion, { workspaceId, recipeId, version });
	const shown = await later.query(get, { workspaceId, id: recipeId });
	expect(shown?.sourceFiles).toEqual([]);
});
