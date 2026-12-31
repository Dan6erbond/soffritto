import { addHours } from "date-fns";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MAX_PHOTO_BYTES } from "#/lib/schemas/file";
import { api, internal } from "./_generated/api";
import { seedWorkspace, setupConvex } from "./test.setup";

const { create, get, preview, update } = api.ingredients;
const { createUploadUrl } = api.files;
const leek = { name: { en: "Leek" }, category: "produce" as const };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function setup() {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	let uploads = 0;
	/** What the browser's upload does. Every file is different, as its address in tests is. */
	const upload = (type = "image/jpeg", size = 3) =>
		t.run((ctx) =>
			ctx.storage.store(
				new Blob([new Uint8Array(size).fill(++uploads)], { type }),
			),
		);
	const isStored = (id: Awaited<ReturnType<typeof upload>>) =>
		t.run(async (ctx) => (await ctx.storage.getUrl(id)) !== null);
	const add = async (photo?: Awaited<ReturnType<typeof upload>>) =>
		seed.member.mutation(create, { workspaceId, ...leek, photo });
	const photoOf = async (id: string) =>
		(await seed.member.query(get, { workspaceId, id }))?.photoUrl;
	const runJobsIn = async (days: number) => {
		vi.setSystemTime(addHours(Date.now(), days * 24));
		await t.mutation(internal.files.deleteRemoved, {});
		await t.mutation(internal.files.deleteAbandoned, {});
		await t.finishAllScheduledFunctions(vi.runAllTimers);
	};
	return { t, ...seed, workspaceId, upload, isStored, add, photoOf, runJobsIn };
}

test("only members get an address to upload to", async () => {
	const { t, member, outsider, workspaceId } = await setup();
	expect(await member.mutation(createUploadUrl, { workspaceId })).toContain(
		"http",
	);
	for (const someone of [outsider, t]) {
		await expect(
			someone.mutation(createUploadUrl, { workspaceId }),
		).rejects.toThrow();
	}
});

test("a saved photo shows wherever the ingredient does", async () => {
	const { member, workspaceId, upload, add, photoOf } = await setup();
	const id = await add(await upload());
	const url = await photoOf(id);
	expect(url).toContain("http");
	const previewed = await member.query(preview, { workspaceId, id });
	expect(previewed?.photoUrl).toBe(url);
	expect(await photoOf(await add())).toBeUndefined();
});

test("an upload is used once, also by another workspace", async () => {
	const { outsider, upload, add, photoOf, workspaceId } = await setup();
	const photo = await upload();
	const id = await add(photo);
	await expect(add(photo)).rejects.toThrow("photo_invalid");

	await outsider.mutation(api.workspaces.create, { name: "Next door" });
	const [other] = await outsider.query(api.workspaces.list);
	await expect(
		outsider.mutation(create, { workspaceId: other._id, ...leek, photo }),
	).rejects.toThrow("photo_invalid");
	await expect(outsider.query(get, { workspaceId, id })).rejects.toThrow(
		"workspace_not_found",
	);
	expect(await photoOf(id)).toBeDefined();
});

test.each([
	["an SVG", "image/svg+xml", 3],
	["a file without a type", "", 3],
	["a file that is too large", "image/png", MAX_PHOTO_BYTES + 1],
])("refuses %s", async (_, type, size) => {
	const { upload, add } = await setup();
	await expect(add(await upload(type, size))).rejects.toThrow("photo_invalid");
});

test("other changes keep the photo, and replaced and cleared ones go after 30 days", async () => {
	const { member, workspaceId, upload, add, photoOf, isStored, runJobsIn } =
		await setup();
	const [first, second] = [await upload(), await upload()];
	const ingredientId = await add(first);
	const change = (changes: object) =>
		member.mutation(update, { workspaceId, ingredientId, ...changes });

	const before = await photoOf(ingredientId);
	await change({ name: { en: "Leeks" } });
	expect(await photoOf(ingredientId)).toBe(before);

	await change({ photo: second });
	expect(await photoOf(ingredientId)).not.toBe(before);
	await change({ photo: null });
	expect(await photoOf(ingredientId)).toBeUndefined();

	await runJobsIn(29);
	expect(await isStored(first)).toBe(true);
	expect(await isStored(second)).toBe(true);
	await runJobsIn(2);
	expect(await isStored(first)).toBe(false);
	expect(await isStored(second)).toBe(false);
});

test("uploads that nobody saved go after a day, however many there are", async () => {
	const { upload, add, isStored, runJobsIn, photoOf } = await setup();
	const saved = await upload();
	const id = await add(saved);
	const abandoned = [];
	for (let i = 0; i < 130; i++) abandoned.push(await upload());
	await runJobsIn(0.5);
	expect(await isStored(abandoned[0])).toBe(true);
	await runJobsIn(1);
	const left = await Promise.all(abandoned.map(isStored));
	expect(left.filter(Boolean)).toHaveLength(0);
	expect(await photoOf(id)).toBeDefined();
});
