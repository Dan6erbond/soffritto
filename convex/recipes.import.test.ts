// @vitest-environment node
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { errorCodeOf } from "#/lib/errors";
import { serveRecipePages } from "../e2e/setup/recipe-pages";
import { api } from "./_generated/api";
import { seedWorkspace, setupConvex } from "./test.setup";

const { archive, create, get, getFrom, readPage } = api.recipes;

let pages: Awaited<ReturnType<typeof serveRecipePages>>;
beforeAll(async () => {
	pages = await serveRecipePages("127.0.0.1");
	vi.stubEnv("IMPORT_LOCAL_ADDRESSES", "127.0.0.1");
});
afterAll(() => {
	pages.stop();
	vi.unstubAllEnvs();
});

async function setup() {
	const t = setupConvex();
	const { workspace, member, outsider } = await seedWorkspace(t);
	const workspaceId = workspace._id;
	const read = (path: string) =>
		member.action(readPage, {
			workspaceId,
			url: new URL(path, pages.origin).href,
		});
	const codeOf = (path: string) => read(path).then(() => "none", errorCodeOf);
	return { t, workspaceId, member, outsider, read, codeOf };
}

test("reads a recipe in English, as text and with a copy of its photo", async () => {
	const { t, read } = await setup();
	const draft = await read("/pancakes.html?utm_source=mail#recipe");
	expect(draft).toMatchObject({
		language: "en",
		measureRegion: "us",
		title: "Fluffy Test Pancakes",
		description: "Soft in the middle & crisp at the edges.",
		servings: 4,
		tags: ["breakfast", "sweet"],
		minutes: { prep: 10, cook: 20, total: 60 },
		source: { url: `${pages.origin}/pancakes.html`, author: "Sam Sample" },
	});
	expect(draft.lines[0]).toEqual({ text: "2 cups all-purpose flour" });
	expect(draft.steps).toHaveLength(3);
	expect(draft.steps[2].text).not.toContain("<");
	expect(draft.photo?.url).not.toContain(pages.origin);
	const stored = await t.run((ctx) =>
		ctx.db.system.query("_storage").collect(),
	);
	expect(stored.map(({ _id }) => _id)).toEqual([draft.photo?.storageId]);
});

test("reads a recipe in German, also if its photo is gone", async () => {
	const { read } = await setup();
	vi.spyOn(console, "warn").mockImplementationOnce(() => {});
	const draft = await read("/kartoffelsuppe.html");
	expect(draft).toMatchObject({
		language: "de",
		measureRegion: "metric",
		servings: 6,
		minutes: { total: 45 },
	});
	expect(draft.steps.map(({ text }) => text)).toEqual([
		"Kartoffeln schälen und würfeln.",
		"Zwiebeln in einem Topf 5 Minuten anschwitzen.",
		"Mit der Brühe aufgießen und 25 Minuten kochen.",
	]);
	expect(draft.photo).toBeUndefined();
});

test("takes over which ingredients a page gives to its steps", async () => {
	const { read } = await setup();
	const { steps } = await read("/risotto.html");
	expect(steps.map(({ uses }) => uses)).toEqual([
		[{ line: 1 }, { line: 2, share: 0.5 }],
		undefined,
		[{ line: 2 }],
	]);
	const { steps: plain } = await read("/pancakes.html");
	expect(plain.some(({ uses }) => uses)).toBe(false);
});

test("says why a page can't be read", async () => {
	const { codeOf } = await setup();
	expect(await codeOf("/no-recipe.html")).toBe("page_without_recipe");
	expect(await codeOf("/missing.html")).toBe("page_unreachable");

	vi.spyOn(AbortSignal, "timeout").mockImplementationOnce(() => {
		const controller = new AbortController();
		setTimeout(() => controller.abort(), 50);
		return controller.signal;
	});
	expect(await codeOf("/slow")).toBe("page_too_slow");
});

test("never reads the local network", async () => {
	const { codeOf, member, workspaceId } = await setup();
	expect(await codeOf("/into-the-network")).toBe("page_not_allowed");
	const { port } = new URL(pages.origin);
	const codeFrom = (host: string) =>
		member
			.action(readPage, {
				workspaceId,
				url: `http://${host}:${port}/pancakes.html`,
			})
			.then(() => "none", errorCodeOf);
	for (const host of ["[::1]", "10.0.0.1", "169.254.169.254"]) {
		expect(await codeFrom(host), host).toBe("page_not_allowed");
	}
	// A name that points into the network is no way around it.
	vi.stubEnv("IMPORT_LOCAL_ADDRESSES", "");
	const code = await codeFrom("localhost");
	vi.stubEnv("IMPORT_LOCAL_ADDRESSES", "127.0.0.1");
	expect(code).toBe("page_not_allowed");
});

test("finds the recipe that came from a page before, also in the archive", async () => {
	const { member, outsider, workspaceId, read } = await setup();
	const { source } = await read("/moved");
	expect(source?.url).toBe(`${pages.origin}/pancakes.html`);
	const url = source?.url ?? "";
	expect(await member.query(getFrom, { workspaceId, url })).toBeNull();

	const recipeId = await member.mutation(create, {
		workspaceId,
		title: { en: "Pancakes" },
		servings: 4,
		lines: [],
		steps: [],
		tags: [],
		source: { url: `${url}?utm_source=mail` },
	});
	const recipe = await member.query(get, { workspaceId, id: recipeId });
	expect(recipe?.source?.url).toBe(url);
	await member.mutation(archive, { workspaceId, recipeId });
	expect(
		await member.query(getFrom, { workspaceId, url: `${url}#comments` }),
	).toMatchObject({ _id: recipeId, name: { en: "Pancakes" } });

	await expect(
		outsider.query(getFrom, { workspaceId, url }),
	).rejects.toMatchObject({ data: { code: "workspace_not_found" } });
	await expect(
		outsider.action(readPage, { workspaceId, url }),
	).rejects.toMatchObject({ data: { code: "workspace_not_found" } });
});
