import { convertSchemaToJsonSchema } from "@tanstack/ai";
import { afterEach, expect, test, vi } from "vitest";
import { shownMessages, suggestionOf } from "#/lib/chats";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { chatTools, talkingTools } from "./lib/ai/tools";
import { seedAi, serveAi, setupConvex } from "./test.setup";

const { create, get, update } = api.ingredients;
const timeZone = "UTC";
const leek = {
	name: { en: "Leek" },
	category: "produce" as const,
	nutrition: { kcal: 61 },
};

afterEach(() => vi.unstubAllGlobals());

async function seedTools() {
	const t = setupConvex();
	const seed = await seedAi(t);
	const { workspaceId, member, model } = seed;
	const ingredientId = await member.mutation(create, { workspaceId, ...leek });

	/** Has the AI answer with these tool calls, and returns what it was told and did. */
	async function use(...answers: Parameters<typeof serveAi>) {
		const calls = serveAi(...answers, ["Done."], ["A title"]);
		const { chatId, runId } = await member.mutation(api.chats.send, {
			workspaceId,
			text: "Please",
			model,
			timeZone,
		});
		await member.action(api.chatAnswers.write, { workspaceId, runId });
		const { page } = await member.query(api.chats.messages, {
			workspaceId,
			chatId,
			paginationOpts: { numItems: 50, cursor: null },
		});
		const parts = shownMessages(
			page.reverse().map(({ message }) => message),
		).flatMap(({ parts }) => parts);
		const results = calls
			.flatMap(({ messages }) => messages)
			.filter(({ role }) => role === "tool")
			.map(({ content }) => content);
		const toolCallIds = parts.flatMap((part) =>
			part.type === "tool-call" ? part.id : [],
		);
		const toolCall = { workspaceId, runId, toolCallId: toolCallIds[0] };
		return { calls, parts, results, toolCall, chatId };
	}
	const show = (id: Id<"ingredients"> = ingredientId) =>
		member.query(get, { workspaceId, id });
	const undo = (
		toolCall: Awaited<ReturnType<typeof use>>["toolCall"],
		who = member,
	) => who.mutation(api.chatActions.undo, toolCall);
	return { t, ...seed, ingredientId, use, show, undo };
}

test("the AI can write markdown notes on ingredients and read them back", async () => {
	const { use, show, ingredientId } = await seedTools();
	await use([
		{
			tool: "update_ingredient",
			args: {
				ingredientId,
				notes: { en: "Store **chilled** and rinse well." },
			},
		},
	]);
	const { results } = await use([
		{ tool: "get_ingredient", args: { id: ingredientId } },
	]);
	expect(JSON.parse(results[0])).toMatchObject({
		notes: { en: "Store **chilled** and rinse well." },
	});
	expect((await show())?.notes?.en).toBeDefined();
});

test("the AI looks things up, and gets no address of a photo", async () => {
	const { use, ingredientId } = await seedTools();
	const { results } = await use(
		[{ tool: "list_ingredients", args: { search: "leek" } }],
		[{ tool: "find_ingredients", args: { names: ["leek", "saffron"] } }],
		[{ tool: "get_ingredient", args: { id: ingredientId } }],
	);
	expect(JSON.parse(results[0])).toEqual({
		ingredients: [{ _id: ingredientId, ...leek }],
		hasMore: false,
	});
	const found = JSON.parse(results.at(-2) ?? "");
	expect(found).toEqual([
		{ name: "leek", matches: [{ _id: ingredientId, name: leek.name }] },
		{ name: "saffron", matches: [] },
	]);
	expect(JSON.parse(results.at(-1) ?? "")).toMatchObject(leek);
});

test("a change clears fields, names the model, and can be undone by everyone", async () => {
	const { t, use, show, undo, owner, outsider, ingredientId } =
		await seedTools();
	const { toolCall } = await use([
		{ tool: "update_ingredient", args: { ingredientId, nutrition: null } },
	]);
	const updated = await show();
	expect(updated?.nutrition).toBeUndefined();
	expect(updated).toMatchObject({
		_id: ingredientId,
		name: leek.name,
		category: "produce",
	});
	const stored = () => t.run((ctx) => ctx.db.get("ingredients", ingredientId));
	expect(await stored()).toMatchObject({
		updatedWith: { provider: "openaiCompatible", model: "small" },
	});
	expect(await stored()).not.toHaveProperty("createdWith");

	const list = (who = owner) => who.query(api.chatActions.list, toolCall);
	expect(await list()).toMatchObject([
		{
			kind: "ingredient",
			type: "changed",
			recordId: ingredientId,
			fields: ["nutrition"],
		},
	]);
	await expect(list(outsider)).rejects.toThrow("workspace_not_found");
	await expect(undo(toolCall, outsider)).rejects.toThrow("workspace_not_found");
	await undo(toolCall, owner);
	expect(await show()).toMatchObject(leek);
	expect(await stored()).not.toHaveProperty("updatedWith");
	expect((await list())[0].undoneAt).toBeDefined();
	// A second time does nothing.
	await undo(toolCall);
});

test("undo leaves what someone has changed since", async () => {
	const { use, show, undo, member, workspaceId, ingredientId } =
		await seedTools();
	const { toolCall } = await use([
		{ tool: "update_ingredient", args: { ingredientId, category: "other" } },
	]);
	await vi.waitFor(() => new Promise((done) => setTimeout(done, 5)));
	await member.mutation(update, {
		workspaceId,
		ingredientId,
		name: { en: "Big leek" },
	});
	await expect(undo(toolCall)).rejects.toThrow("changed_since");
	expect(await show()).toMatchObject({ name: { en: "Big leek" } });
});

test("undo removes what was added, but not while something points to it", async () => {
	const { use, show, undo, member, workspaceId } = await seedTools();
	const { toolCall, results } = await use([
		{
			tool: "create_ingredient",
			args: { name: { en: "Lemon" }, category: "produce" },
		},
	]);
	const { _id } = JSON.parse(results[0]);
	const juiceId = await member.mutation(create, {
		workspaceId,
		name: { en: "Lemon juice" },
		category: "produce",
		partOf: { ingredientId: _id },
	});
	await expect(undo(toolCall)).rejects.toThrow("still_used");
	await member.mutation(update, {
		workspaceId,
		ingredientId: juiceId,
		partOf: null,
	});
	await undo(toolCall);
	expect(await show(_id)).toBeNull();
});

test("the AI reads why a call failed, and nothing was changed", async () => {
	const { use, show, ingredientId } = await seedTools();
	const { results } = await use([
		{
			tool: "update_ingredient",
			args: { ingredientId, partOf: { ingredientId } },
		},
	]);
	expect(results[0]).toContain("ingredient_part_of_itself");
	expect(await show()).toMatchObject(leek);
});

test("a tool call can't claim to belong to another answer", async () => {
	const { use, owner, outsider, member, workspaceId, ingredientId } =
		await seedTools();
	const { toolCall } = await use(["Hi"]);
	const call = { runId: toolCall.runId, toolCallId: "a" };
	// The answer is finished.
	await expect(
		owner.mutation(update, { workspaceId, ingredientId, toolCall: call }),
	).rejects.toThrow("chat_not_found");
	await outsider.mutation(api.workspaces.create, { name: "Other" });
	const [other] = await outsider.query(api.workspaces.list);
	await expect(
		outsider.mutation(create, {
			workspaceId: other._id,
			...leek,
			toolCall: call,
		}),
	).rejects.toThrow("chat_not_found");
	expect(member).toBeDefined();
});

test("a model that can't use tools gets none, and says so", async () => {
	const { owner, member, workspaceId, model } = await seedTools();
	const other = { ...model, model: "other" };
	await owner.mutation(api.aiProviders.setModels, {
		workspaceId,
		feature: "chat",
		models: [other],
	});
	const calls = serveAi(["Hi"], ["A title"]);
	const { runId } = await member.mutation(api.chats.send, {
		workspaceId,
		text: "Hi",
		model: other,
		timeZone,
	});
	await member.action(api.chatAnswers.write, { workspaceId, runId });
	expect(calls[0].tools ?? []).toEqual([]);
	expect(JSON.stringify(calls[0].messages)).toContain("can't use tools");
});

const lastRunOf = async (
	{ member, workspaceId }: Awaited<ReturnType<typeof seedTools>>,
	chatId: Id<"chats">,
) =>
	(await member.query(api.chats.get, { workspaceId, chatId }))?.lastRun ??
	expect.fail("There is no answer.");

test("archiving asks first, and a yes of anyone counts once", async () => {
	const seed = await seedTools();
	const { use, show, undo, owner, outsider, ingredientId } = seed;
	const { calls, toolCall } = await use([
		{ tool: "archive_ingredients", args: { ingredientIds: [ingredientId] } },
	]);
	expect(await show()).not.toHaveProperty("archivedAt");
	const state = (who = owner) => who.query(api.chatRuns.callState, toolCall);
	expect(await state()).toBe("open");
	await expect(state(outsider)).rejects.toThrow("workspace_not_found");

	const reply = (approved: boolean, who = owner) =>
		who.mutation(api.chatRuns.reply, { ...toolCall, reply: { approved } });
	await expect(reply(true, outsider)).rejects.toThrow("workspace_not_found");
	const runId = (await reply(true)) ?? expect.fail("Nothing goes on.");
	await expect(reply(false)).rejects.toThrow("chat_already_answered");

	const next = serveAi(["Archived."]);
	const { workspaceId } = seed;
	await owner.action(api.chatAnswers.write, { workspaceId, runId });
	expect(await show()).toHaveProperty("archivedAt");
	expect(next[0].messages.at(-1)).toMatchObject({ role: "tool" });
	expect(next[0].messages.at(-1)?.content).toContain("Archived");
	expect(calls.length).toBeGreaterThan(0);
	expect(await state()).toBeNull();
	// The call belongs to the first answer, and its change to the second one.
	expect(await owner.query(api.chatActions.list, toolCall)).toMatchObject([
		{ type: "archived", recordId: ingredientId },
	]);
	await undo(toolCall);
	expect(await show()).not.toHaveProperty("archivedAt");
});

test("a no changes nothing, and costs no answer", async () => {
	const seed = await seedTools();
	const { use, show, member, ingredientId } = seed;
	const { toolCall } = await use([
		{ tool: "archive_ingredients", args: { ingredientIds: [ingredientId] } },
	]);
	expect(
		await member.mutation(api.chatRuns.reply, {
			...toolCall,
			reply: { approved: false },
		}),
	).toBeNull();
	expect(await member.query(api.chatRuns.callState, toolCall)).toBeNull();
	expect(await show()).not.toHaveProperty("archivedAt");
});

test("writing something else takes the question away", async () => {
	const seed = await seedTools();
	const { use, show, member, workspaceId, model, ingredientId } = seed;
	const { toolCall, chatId } = await use([
		{ tool: "archive_ingredients", args: { ingredientIds: [ingredientId] } },
	]);
	const calls = serveAi(["Fine."]);
	const { runId } = await member.mutation(api.chats.send, {
		workspaceId,
		chatId,
		text: "Forget it",
		model,
		timeZone,
	});
	await expect(
		member.mutation(api.chatRuns.reply, {
			...toolCall,
			reply: { approved: true },
		}),
	).rejects.toThrow("chat_already_answered");
	await member.action(api.chatAnswers.write, { workspaceId, runId });
	const [tool, question] = calls[0].messages.slice(-2);
	expect(tool.content).toContain("instead of answering");
	expect(question.content).toContain("Forget it");
	expect(await show()).not.toHaveProperty("archivedAt");
});

test("an approved change that broke off can be tried again", async () => {
	const seed = await seedTools();
	const { use, show, member, workspaceId, model, ingredientId } = seed;
	const { toolCall, chatId } = await use([
		{ tool: "archive_ingredients", args: { ingredientIds: [ingredientId] } },
	]);
	await member.mutation(api.chatRuns.reply, {
		...toolCall,
		reply: { approved: true },
	});
	// The action never began, so the check ends the answer.
	const { _id } = await lastRunOf(seed, chatId);
	await member.mutation(internal.chatRuns.settle, {
		workspaceId,
		runId: _id,
		error: "ai_answer_interrupted",
	});
	const { runId } = await member.mutation(api.chats.send, {
		workspaceId,
		chatId,
		model,
		timeZone,
	});
	serveAi(["Archived."]);
	await member.action(api.chatAnswers.write, { workspaceId, runId });
	expect(await show()).toHaveProperty("archivedAt");
});

test("changing more than five things needs a yes, and is undone as a whole", async () => {
	const seed = await seedTools();
	const { use, show, undo, member, workspaceId, ingredientId } = seed;
	const change = { ingredientId, category: "other" };
	const { results } = await use(
		Array.from({ length: 6 }, () => ({
			tool: "update_ingredient",
			args: change,
		})),
	);
	expect(results.slice(0, 5).join()).not.toContain("need a yes");
	expect(results[5]).toContain("need a yes");

	const otherId = await member.mutation(create, {
		workspaceId,
		name: { en: "Nuts" },
		category: "produce",
		nutrition: { kcal: 600 },
	});
	const changes = [ingredientId, otherId].map((id) => ({
		ingredientId: id,
		category: "baking",
		nutrition: null,
	}));
	const { toolCall } = await use([
		{ tool: "update_ingredients", args: { changes } },
	]);
	const runId = await member.mutation(api.chatRuns.reply, {
		...toolCall,
		reply: { approved: true },
	});
	serveAi(["Done."]);
	await member.action(api.chatAnswers.write, {
		workspaceId,
		runId: runId ?? expect.fail("Nothing goes on."),
	});
	const nuts = await show(otherId);
	expect(nuts).toMatchObject({ category: "baking" });
	expect(nuts).not.toHaveProperty("nutrition");
	await undo(toolCall);
	expect(await show(otherId)).toMatchObject({ nutrition: { kcal: 600 } });
});

const question = {
	question: "Which leek?",
	options: [{ label: "The green one" }, { label: "The white one" }],
};

test("a question waits for a tap, and the answer goes on with it", async () => {
	const { use, owner, workspaceId } = await seedTools();
	const { toolCall, calls } = await use([{ tool: "ask_user", args: question }]);
	// Nothing was written after the question, except the title.
	expect(calls).toHaveLength(2);
	const reply = (reply: { answer: string } | { approved: boolean }) =>
		owner.mutation(api.chatRuns.reply, { ...toolCall, reply });
	await expect(reply({ approved: true })).rejects.toThrow("chat_not_found");
	const runId = await reply({ answer: "The green one" });
	await expect(reply({ answer: "The white one" })).rejects.toThrow(
		"chat_already_answered",
	);
	const next = serveAi(["Good choice."]);
	await owner.action(api.chatAnswers.write, {
		workspaceId,
		runId: runId ?? expect.fail("Nothing goes on."),
	});
	expect(next).toHaveLength(1);
	expect(next[0].messages.at(-1)).toMatchObject({
		role: "tool",
		content: JSON.stringify({ answer: "The green one" }),
	});
});

test("a typed answer works, too", async () => {
	const { use, member, workspaceId, model } = await seedTools();
	const { chatId } = await use([{ tool: "ask_user", args: question }]);
	const calls = serveAi(["Fine."]);
	const { runId } = await member.mutation(api.chats.send, {
		workspaceId,
		chatId,
		text: "Both",
		model,
		timeZone,
	});
	await member.action(api.chatAnswers.write, { workspaceId, runId });
	const [tool, typed] = calls[0].messages.slice(-2);
	expect(tool.content).toContain("may be the answer");
	expect(typed.content).toContain("Both");
});

test("a suggestion ends the answer without another turn, unless nothing was said", async () => {
	const { use } = await seedTools();
	const suggest = { tool: "suggest_reply", args: { text: "And for 8?" } };
	const { calls, parts } = await use(["Here you go.", suggest]);
	// The answer and the title.
	expect(calls).toHaveLength(2);
	expect(suggestionOf([{ id: "1", role: "assistant", parts }])).toBe(
		"And for 8?",
	);
	const silent = await use([suggest]);
	expect(silent.calls).toHaveLength(3);
});

type JsonSchema = {
	description?: string;
	properties?: Record<string, JsonSchema>;
	items?: JsonSchema;
	anyOf?: JsonSchema[];
};

/** The arguments without a description, also inside of others. */
function undescribed(schema: JsonSchema, path: string): string[] {
	const parts = [
		...(schema.anyOf ?? []),
		...(schema.items ? [schema.items] : []),
	];
	return [
		...Object.entries(schema.properties ?? {}).flatMap(([name, property]) => [
			...(property.description ||
			property.anyOf?.some(({ description }) => description)
				? []
				: [`${path}.${name}`]),
			...undescribed(property, `${path}.${name}`),
		]),
		...parts.flatMap((part) => undescribed(part, path)),
	];
}

const definitions = [
	...talkingTools,
	...chatTools.map(({ definition }) => definition),
];
const schemaOf = ({ inputSchema }: (typeof definitions)[number]) =>
	convertSchemaToJsonSchema(inputSchema) as JsonSchema;
/** Names of languages explain themselves. */
const isLanguage = (path: string) => /\.(en|de)$/.test(path);

test("every argument of a tool has a description", () => {
	const missing = definitions.flatMap((tool) =>
		undescribed(schemaOf(tool), tool.name),
	);
	expect(missing.filter((path) => !isLanguage(path))).toEqual([]);
});

test("each tool stays compact, and its first sentence stays short", () => {
	for (const { name, description, inputSchema } of definitions) {
		const [first] = description.split(". ");
		expect(first.length, name).toBeLessThan(120);
		const serialized = JSON.stringify([
			name,
			description,
			convertSchemaToJsonSchema(inputSchema),
		]);
		// About four characters are a token.
		expect(serialized.length / 4, name).toBeLessThan(2500);
	}
});
