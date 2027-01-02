import { afterEach, expect, test, vi } from "vitest";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { seedAi, serveAi, setupConvex, signUp } from "./test.setup";

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

async function seedImport() {
	const t = setupConvex();
	const seed = await seedAi(t, 100_000, ["tools", "photos"]);
	const { workspaceId, owner, model } = seed;
	await owner.mutation(api.aiProviders.setModels, {
		workspaceId,
		feature: "recipeImport",
		models: [model],
	});
	const otherModel = { providerId: model.providerId, model: "other" };
	return { t, ...seed, otherModel };
}

async function uploadPhoto(
	t: ReturnType<typeof setupConvex>,
	contentType = "image/png",
): Promise<Id<"_storage">> {
	return t.run((ctx) =>
		ctx.storage.store(
			new Blob([new Uint8Array([1, 2, 3, 4])], { type: contentType }),
		),
	);
}

test("scripted import looks up ingredients and tags, links them, keeps files, and sets createdWith", async () => {
	const { t, workspaceId, owner, member, model } = await seedImport();
	const onionId = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Onion" },
		category: "produce",
	});
	// Seed an existing tag via a recipe (tags are created through records).
	await member.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Existing Dish" },
		servings: 2,
		lines: [],
		steps: [],
		tags: ["Quick"],
	});

	const photoStorageId = await uploadPhoto(t);
	const draftJson = JSON.stringify({
		language: "en",
		title: "Onion Soup",
		description: "Warm and **comforting**.",
		servings: 4,
		lines: [
			{ text: "2 onions, sliced", ingredientId: onionId },
			{ text: "salt to taste", unclear: true },
		],
		steps: [{ text: "Cook the onions slowly." }],
		tags: ["Quick", "Winter"],
		minutes: { prep: 10, cook: 30, total: 40 },
	});

	const calls = serveAi(
		[
			{ tool: "find_ingredients", args: { names: ["onion", "salt"] } },
			{ tool: "list_tags", args: {} },
		],
		[draftJson],
	);

	const { importId, runId } = await member.mutation(api.recipeImports.start, {
		workspaceId,
		text: "2 onions, salt. Cook slowly.",
		files: [{ storageId: photoStorageId, name: "page1.png" }],
	});
	await member.action(api.recipeImportAnswers.run, { workspaceId, runId });

	// Tools were called and returned existing workspace data.
	const toolResults = calls
		.flatMap(({ messages }) => messages)
		.filter(({ role }) => role === "tool")
		.map(({ content }) => JSON.parse(content));
	expect(toolResults).toHaveLength(2);
	expect(toolResults[0]).toEqual([
		{ name: "onion", matches: [{ _id: onionId, name: { en: "Onion" } }] },
		{ name: "salt", matches: [] },
	]);
	expect(toolResults[1]).toEqual([{ _id: expect.any(String), name: "Quick" }]);

	// Import result has validated draft, matched ingredients, and attached source files.
	const shown = await member.query(api.recipeImports.get, {
		workspaceId,
		importId,
	});
	expect(shown?.draft).toMatchObject({
		language: "en",
		title: "Onion Soup",
		tags: ["Quick", "Winter"],
	});
	expect(shown?.ingredients).toMatchObject([
		{ _id: onionId, name: { en: "Onion" } },
	]);
	expect(shown?.files).toHaveLength(1);
	const sourceFileId = shown?.files[0]?._id;
	if (!sourceFileId) throw new Error("Expected attached source file");

	// Never appears in normal chat list or chats.get.
	const listedChats = await member.query(api.chats.list, {
		workspaceId,
		paginationOpts: { numItems: 20, cursor: null },
	});
	expect(listedChats.page).toEqual([]);
	expect(
		await member.query(api.chats.get, { workspaceId, chatId: importId }),
	).toBeNull();

	// Appears in jobs.list for the owner of the import, but NOT for other workspace members.
	const memberJobs = await member.query(api.jobs.list, { workspaceId });
	expect(memberJobs).toMatchObject([
		{ type: "import", _id: importId, finishedAt: expect.any(Number) },
	]);
	expect(memberJobs[0]).not.toHaveProperty("recipeId");
	expect(await owner.query(api.jobs.list, { workspaceId })).toEqual([]);

	// Saving the recipe takes over the import's source file, sets createdWith, and marks the import saved.
	const recipeId = await member.mutation(api.recipes.create, {
		workspaceId,
		importId,
		title: { en: "Onion Soup" },
		servings: 4,
		lines: [{ id: "l1", item: { ingredientId: onionId }, isOptional: false }],
		steps: [
			{
				id: "s1",
				text: { en: JSON.stringify(plainToRichText("Cook the onions.")) },
			},
		],
		tags: ["Quick", "Winter"],
		sourceFiles: [{ fileId: sourceFileId }],
	});
	const savedRecipe = await t.run((ctx) => ctx.db.get("recipes", recipeId));
	expect(savedRecipe?.sourceFileIds).toEqual([sourceFileId]);
	expect(savedRecipe?.createdWith).toEqual({
		provider: "openaiCompatible",
		model: model.model,
	});
	const jobsAfterSave = await member.query(api.jobs.list, { workspaceId });
	expect(jobsAfterSave).toMatchObject([
		{ type: "import", _id: importId, recipeId },
	]);
});

test("find_ingredients looks up 50 names in a single call", async () => {
	const { workspaceId, member } = await seedImport();
	const names = Array.from(
		{ length: 50 },
		(_, index) => `Ingredient ${index + 1}`,
	);
	const firstId = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Ingredient 1" },
		category: "other",
	});
	const draftJson = JSON.stringify({
		language: "en",
		title: "Big Stew",
		lines: [{ text: "100 g Ingredient 1", ingredientId: firstId }],
		steps: [{ text: "Simmer all." }],
		minutes: {},
	});
	const calls = serveAi(
		[{ tool: "find_ingredients", args: { names } }],
		[draftJson],
	);
	const { runId } = await member.mutation(api.recipeImports.start, {
		workspaceId,
		text: names.join(", "),
	});
	await member.action(api.recipeImportAnswers.run, { workspaceId, runId });

	const toolResult = calls
		.flatMap(({ messages }) => messages)
		.find(({ role }) => role === "tool");
	const parsed = JSON.parse(toolResult?.content ?? "[]");
	expect(parsed).toHaveLength(50);
	expect(parsed[0]).toEqual({
		name: "Ingredient 1",
		matches: [{ _id: firstId, name: { en: "Ingredient 1" } }],
	});
});

test("answerOnLastTurn strips tools on the final turn when a model keeps searching", async () => {
	const { workspaceId, member } = await seedImport();
	const searchCall = [{ tool: "find_ingredients", args: { names: ["flour"] } }];
	const finalJson = JSON.stringify({
		language: "en",
		title: "Bread",
		lines: [{ text: "500 g flour" }],
		steps: [{ text: "Bake." }],
		minutes: {},
	});
	// 5 turns of tool calls, then on turn 6 (the last turn) tools are stripped and it answers.
	const calls = serveAi(
		searchCall,
		searchCall,
		searchCall,
		searchCall,
		searchCall,
		[finalJson],
	);

	const { importId, runId } = await member.mutation(api.recipeImports.start, {
		workspaceId,
		text: "500 g flour. Bake.",
	});
	await member.action(api.recipeImportAnswers.run, { workspaceId, runId });

	expect(calls).toHaveLength(6);
	expect(calls[0].tools?.length).toBeGreaterThan(0);
	expect(calls[4].tools?.length).toBeGreaterThan(0);
	expect(calls[5].tools ?? []).toEqual([]);

	const shown = await member.query(api.recipeImports.get, {
		workspaceId,
		importId,
	});
	expect(shown?.draft?.title).toBe("Bread");
	expect(shown?.lastRun?.error).toBeUndefined();
});

test("ingredientId from another workspace is dropped by the server", async () => {
	const { t, workspaceId, member } = await seedImport();
	const nora = await signUp(t, "nora");
	await nora.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: otherWorkspaceId }] = await nora.query(api.workspaces.list);
	const foreignId = await nora.mutation(api.ingredients.create, {
		workspaceId: otherWorkspaceId,
		name: { en: "Secret Spice" },
		category: "herbs_and_spices",
	});

	const draftJson = JSON.stringify({
		language: "en",
		title: "Soup",
		lines: [{ text: "1 tsp secret spice", ingredientId: foreignId }],
		steps: [{ text: "Stir." }],
		minutes: {},
	});
	serveAi([draftJson]);

	const { importId, runId } = await member.mutation(api.recipeImports.start, {
		workspaceId,
		text: "1 tsp secret spice",
	});
	await member.action(api.recipeImportAnswers.run, { workspaceId, runId });

	const shown = await member.query(api.recipeImports.get, {
		workspaceId,
		importId,
	});
	expect(shown?.draft?.lines[0]).toEqual({ text: "1 tsp secret spice" });
	expect(shown?.draft?.lines[0].ingredientId).toBeUndefined();
	expect(shown?.ingredients).toEqual([]);
});

test("nobody else in the workspace and no outsider can read, stop or repeat an import", async () => {
	const { workspaceId, owner, member, outsider } = await seedImport();
	const { importId, runId } = await member.mutation(api.recipeImports.start, {
		workspaceId,
		text: "Pasta",
	});

	// Another member in the same workspace is refused everywhere.
	expect(
		await owner.query(api.recipeImports.get, { workspaceId, importId }),
	).toBeNull();
	await expect(
		owner.query(api.chatRuns.pieces, { workspaceId, runId, after: 0 }),
	).rejects.toThrow("chat_not_found");
	await expect(
		owner.mutation(api.chatRuns.stop, { workspaceId, runId }),
	).rejects.toThrow("chat_not_found");
	await expect(
		owner.mutation(api.recipeImports.retry, { workspaceId, importId }),
	).rejects.toThrow("chat_not_found");

	// Outsider is refused at workspace boundary.
	await expect(
		outsider.query(api.recipeImports.get, { workspaceId, importId }),
	).rejects.toThrow("workspace_not_found");
	await expect(
		outsider.mutation(api.chatRuns.stop, { workspaceId, runId }),
	).rejects.toThrow("workspace_not_found");
	await expect(
		outsider.mutation(api.recipeImports.retry, { workspaceId, importId }),
	).rejects.toThrow("workspace_not_found");
});

test("a model that cannot read the attached files is refused", async () => {
	const { t, workspaceId, owner, member, model, otherModel } =
		await seedImport();
	// Configure both "small" (photos only) and "other" (no files).
	await owner.mutation(api.aiProviders.setModels, {
		workspaceId,
		feature: "recipeImport",
		models: [model, otherModel],
	});

	const photoId = await uploadPhoto(t, "image/png");
	// Picking "other" (cannot read photos) is rejected.
	await expect(
		member.mutation(api.recipeImports.start, {
			workspaceId,
			files: [{ storageId: photoId, name: "photo.png" }],
			model: otherModel,
		}),
	).rejects.toThrow("ai_model_not_found");

	// Uploading a PDF when no configured model reads PDFs is rejected.
	const pdfId = await uploadPhoto(t, "application/pdf");
	await expect(
		member.mutation(api.recipeImports.start, {
			workspaceId,
			files: [{ storageId: pdfId, name: "recipe.pdf" }],
		}),
	).rejects.toThrow("ai_model_not_found");
});

test("deleting old imports removes their records and unused files, but keeps saved recipe files", async () => {
	vi.useFakeTimers();
	const { t, workspaceId, member } = await seedImport();
	const keptUpload = await uploadPhoto(t);
	const droppedUpload = await uploadPhoto(t);

	serveAi([
		JSON.stringify({
			language: "en",
			title: "Saved Dish",
			lines: [],
			steps: [],
			minutes: {},
		}),
	]);
	const { importId, runId } = await member.mutation(api.recipeImports.start, {
		workspaceId,
		files: [
			{ storageId: keptUpload, name: "kept.png" },
			{ storageId: droppedUpload, name: "dropped.png" },
		],
	});
	await member.action(api.recipeImportAnswers.run, { workspaceId, runId });

	const shown = await member.query(api.recipeImports.get, {
		workspaceId,
		importId,
	});
	const [keptFile, droppedFile] = shown?.files ?? [];

	// Save the recipe keeping only the first file.
	const recipeId = await member.mutation(api.recipes.create, {
		workspaceId,
		importId,
		title: { en: "Saved Dish" },
		servings: 2,
		lines: [],
		steps: [],
		tags: [],
		sourceFiles: [{ fileId: keptFile._id }],
	});

	// Advance more than a day and run daily cleanup.
	vi.advanceTimersByTime(2 * 24 * 60 * 60 * 1000);
	await t.mutation(internal.chats.deleteOldImports, {});

	// The import chat, messages, and runs are gone.
	expect(await t.run((ctx) => ctx.db.get("chats", importId))).toBeNull();
	expect(await t.run((ctx) => ctx.db.get("chatRuns", runId))).toBeNull();

	// The file taken over by the saved recipe is still active; the unused one is marked removed.
	const keptDoc = await t.run((ctx) => ctx.db.get("files", keptFile._id));
	const droppedDoc = await t.run((ctx) => ctx.db.get("files", droppedFile._id));
	expect(keptDoc?.removedAt).toBeUndefined();
	expect(droppedDoc?.removedAt).toBeDefined();

	// The saved recipe still returns its source file.
	const recipe = await member.query(api.recipes.get, {
		workspaceId,
		id: recipeId,
	});
	expect(recipe?.sourceFiles.map(({ _id }) => _id)).toEqual([keptFile._id]);
});
