import { afterEach, expect, test, vi } from "vitest";
import { shownMessages } from "#/lib/chats";
import { richTextSchema } from "#/lib/schemas/rich-text";
import { richTextToMarkdown } from "#/lib/schemas/rich-text-markdown";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { seedAi, serveAi, setupConvex } from "./test.setup";

const timeZone = "UTC";

afterEach(() => vi.unstubAllGlobals());

async function seedRecipeChat() {
	const t = setupConvex();
	const seed = await seedAi(t);
	const { workspaceId, member, model } = seed;
	const leekId = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Leek" },
		category: "produce",
	});
	const existingRecipeId = await member.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Basic Stock" },
		servings: 4,
		lines: [
			{
				id: "base-1",
				item: { ingredientId: leekId },
				isOptional: false,
			},
		],
		steps: [],
		tags: ["Soup", "Quick"],
	});

	async function runTools(...answers: Parameters<typeof serveAi>) {
		const calls = serveAi(...answers, ["Done."], ["Leek soup chat"]);
		const { chatId, runId } = await member.mutation(api.chats.send, {
			workspaceId,
			text: "Let's cook",
			model,
			timeZone,
		});
		await member.action(api.chatAnswers.write, { workspaceId, runId });
		const page = (
			await member.query(api.chats.messages, {
				workspaceId,
				chatId,
				paginationOpts: { numItems: 50, cursor: null },
			})
		).page.reverse();
		const parts = shownMessages(page.map((m) => m.message)).flatMap(
			(m) => m.parts,
		);
		const results = calls.flatMap((c) =>
			c.messages.filter((m) => m.role === "tool").map((m) => m.content),
		);
		const firstCallId = parts.find((p) => p.type === "tool-call")?.id ?? "";
		return {
			calls,
			results,
			chatId,
			toolCall: { workspaceId, runId, toolCallId: firstCallId },
		};
	}

	const showRecipe = (id: Id<"recipes">) =>
		member.query(api.recipes.get, { workspaceId, id });
	const undo = (
		toolCall: Awaited<ReturnType<typeof runTools>>["toolCall"],
		who = member,
	) => who.mutation(api.chatActions.undo, toolCall);

	return {
		t,
		...seed,
		leekId,
		existingRecipeId,
		use: runTools,
		showRecipe,
		undo,
	};
}

test("creates a recipe with new ingredients, markdown, tags, web source, chatId, and undo", async () => {
	const { t, use, showRecipe, undo, member, workspaceId, leekId } =
		await seedRecipeChat();

	const { results: lookupResults } = await use(
		[{ tool: "list_tags", args: {} }],
		[{ tool: "list_recipes", args: { search: "Stock" } }],
	);
	expect(JSON.parse(lookupResults[0])).toEqual([
		expect.objectContaining({ name: "Quick" }),
		expect.objectContaining({ name: "Soup" }),
	]);
	expect(JSON.parse(lookupResults.at(-1) ?? "")).toMatchObject({
		recipes: [expect.objectContaining({ title: { en: "Basic Stock" } })],
		hasMore: false,
	});

	const { results, toolCall, chatId } = await use([
		{
			tool: "create_recipe",
			args: {
				title: { en: "Leek Potato Soup" },
				description: { en: "A **creamy** winter soup." },
				servings: 4,
				lines: [
					{
						id: "l1",
						item: { ingredientId: leekId },
						amount: { value: 2, unit: "piece" },
						isOptional: false,
					},
					{
						id: "l2",
						item: {
							newIngredient: {
								name: { en: "Potato" },
								category: "produce",
							},
						},
						amount: { value: 500, unit: "g" },
						isOptional: false,
					},
				],
				steps: [
					{
						id: "s1",
						text: { en: "1. Slice the **leek**\n2. Simmer with potatoes" },
						kind: "cook",
						minutes: 25,
						uses: [{ id: "u1", lineId: "l1" }],
					},
				],
				tags: ["Soup"],
				source: {
					url: "https://example.com/leek-soup",
					author: "Chef Example",
				},
			},
		},
	]);

	const { _id: recipeId } = JSON.parse(results[0]) as { _id: Id<"recipes"> };
	const shown = await showRecipe(recipeId);
	expect(shown).toMatchObject({
		title: { en: "Leek Potato Soup" },
		servings: 4,
		source: {
			url: "https://example.com/leek-soup",
			author: "Chef Example",
		},
		created: { chatId },
		updated: { chatId },
	});
	expect(richTextSchema.safeParse(shown?.description?.en).success).toBe(true);
	expect(richTextToMarkdown(shown?.description?.en)).toBe(
		"A **creamy** winter soup.",
	);
	expect(richTextToMarkdown(shown?.steps[0]?.text.en)).toBe(
		"1. Slice the **leek**\n2. Simmer with potatoes",
	);
	expect(shown?.tags.map(({ name }) => name)).toEqual(["Soup"]);
	const potatoLine = shown?.lines.find(({ id }) => id === "l2");
	const potatoId =
		potatoLine && "ingredientId" in potatoLine.item
			? potatoLine.item.ingredientId
			: expect.fail("Missing new ingredient");

	// get_recipe returns markdown for description and steps.
	const { results: readResults } = await use([
		{ tool: "get_recipe", args: { id: recipeId } },
	]);
	expect(JSON.parse(readResults[0])).toMatchObject({
		_id: recipeId,
		description: { en: "A **creamy** winter soup." },
		steps: [
			expect.objectContaining({
				id: "s1",
				text: { en: "1. Slice the **leek**\n2. Simmer with potatoes" },
			}),
		],
	});

	// Undoing create_recipe removes both the recipe and the new ingredient.
	await undo(toolCall);
	expect(await showRecipe(recipeId)).toBeNull();
	expect(
		await member.query(api.ingredients.get, { workspaceId, id: potatoId }),
	).toBeNull();
	expect(
		await t.run((ctx) => ctx.db.get("ingredients", leekId)),
	).not.toBeNull();
});

test("changing a single line preserves all other line and step IDs and supports undo", async () => {
	const { use, showRecipe, undo, member, workspaceId, leekId } =
		await seedRecipeChat();
	const creamId = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Cream" },
		category: "dairy",
	});
	const recipeId = await member.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Creamy Leeks" },
		servings: 2,
		lines: [
			{
				id: "line-leek",
				item: { ingredientId: leekId },
				amount: { value: 2, unit: "piece" },
				isOptional: false,
			},
			{
				id: "line-cream",
				item: { ingredientId: creamId },
				amount: { value: 100, unit: "ml" },
				isOptional: false,
			},
		],
		steps: [
			{
				id: "step-1",
				text: {
					en: JSON.stringify({
						root: {
							type: "root",
							version: 1,
							children: [
								{
									type: "paragraph",
									version: 1,
									children: [
										{
											type: "text",
											version: 1,
											text: "Cook the leeks.",
											format: 0,
											detail: 0,
											mode: "normal",
											style: "",
										},
									],
								},
							],
						},
					}),
				},
				uses: [{ id: "use-1", lineId: "line-leek" }],
			},
		],
		tags: ["Quick"],
	});

	const { toolCall, chatId } = await use([
		{
			tool: "update_recipe",
			args: {
				recipeId,
				servings: 4,
				lines: [
					{
						id: "line-leek",
						item: { ingredientId: leekId },
						amount: { value: 4, unit: "piece" },
						isOptional: false,
					},
				],
			},
		},
	]);

	const updated = await showRecipe(recipeId);
	expect(updated?.servings).toBe(4);
	expect(updated?.lines.map(({ id }) => id)).toEqual(["line-leek"]);
	expect(updated?.steps.map(({ id }) => id)).toEqual(["step-1"]);
	expect(updated?.steps[0]?.uses?.map(({ id }) => id)).toEqual(["use-1"]);
	expect(updated?.updated.chatId).toBe(chatId);
	expect(updated?.created.chatId).toBeUndefined();

	await undo(toolCall);
	const restored = await showRecipe(recipeId);
	expect(restored?.servings).toBe(2);
	expect(restored?.lines.map(({ id }) => id)).toEqual([
		"line-leek",
		"line-cream",
	]);
});

test("archive_recipe asks for approval, archives on yes, and can be undone", async () => {
	const {
		use,
		showRecipe,
		undo,
		owner,
		outsider,
		workspaceId,
		existingRecipeId,
	} = await seedRecipeChat();

	const { toolCall } = await use([
		{ tool: "archive_recipe", args: { recipeId: existingRecipeId } },
	]);
	expect(await showRecipe(existingRecipeId)).not.toHaveProperty("archivedAt");
	expect(await owner.query(api.chatRuns.callState, toolCall)).toBe("open");
	await expect(
		outsider.query(api.chatRuns.callState, toolCall),
	).rejects.toThrow("workspace_not_found");

	const runId = await owner.mutation(api.chatRuns.reply, {
		...toolCall,
		reply: { approved: true },
	});
	serveAi(["Archived."]);
	await owner.action(api.chatAnswers.write, {
		workspaceId,
		runId: runId ?? expect.fail("Expected follow-up run"),
	});
	expect(await showRecipe(existingRecipeId)).toHaveProperty("archivedAt");

	await undo(toolCall, owner);
	expect(await showRecipe(existingRecipeId)).not.toHaveProperty("archivedAt");
});

test("undo refuses to delete a created recipe that another recipe uses", async () => {
	const { use, undo, member, workspaceId, leekId } = await seedRecipeChat();
	const { results, toolCall } = await use([
		{
			tool: "create_recipe",
			args: {
				title: { en: "Sub Sauce" },
				servings: 2,
				lines: [
					{
						id: "l1",
						item: { ingredientId: leekId },
						isOptional: false,
					},
				],
				steps: [],
				tags: [],
			},
		},
	]);
	const { _id: sauceId } = JSON.parse(results[0]) as { _id: Id<"recipes"> };
	await member.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Main Dish" },
		servings: 2,
		lines: [{ id: "m1", item: { recipeId: sauceId }, isOptional: false }],
		steps: [],
		tags: [],
	});

	await expect(undo(toolCall)).rejects.toThrow("still_used");
});

test("system prompt includes tag guardrail only when workspace uses existing tags only", async () => {
	const { use, owner, workspaceId } = await seedRecipeChat();

	// Default workspace setting is "existing".
	const first = await use(["Hello"]);
	expect(JSON.stringify(first.calls[0].messages)).toContain(
		"Only use existing tags is enabled",
	);

	await owner.mutation(api.workspaces.updateImportTags, {
		workspaceId,
		importTags: "all",
	});
	const second = await use(["Hello again"]);
	expect(JSON.stringify(second.calls[0].messages)).not.toContain(
		"Only use existing tags is enabled",
	);
});
