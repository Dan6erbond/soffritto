import { convertSchemaToJsonSchema } from "@tanstack/ai";
import { afterEach, expect, test, vi } from "vitest";
import { shownMessages } from "#/lib/chats";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { chatTools } from "./lib/ai/tools";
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
		return { calls, parts, results, toolCall };
	}
	const show = (id: Id<"ingredients"> = ingredientId) =>
		member.query(get, { workspaceId, id });
	const undo = (
		toolCall: Awaited<ReturnType<typeof use>>["toolCall"],
		who = member,
	) => who.mutation(api.chatActions.undo, toolCall);
	return { t, ...seed, ingredientId, use, show, undo };
}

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

const schemaOf = ({ definition }: (typeof chatTools)[number]) =>
	convertSchemaToJsonSchema(definition.inputSchema) as JsonSchema;
/** Names of languages explain themselves. */
const isLanguage = (path: string) => /\.(en|de)$/.test(path);

test("every argument of a tool has a description", () => {
	const missing = chatTools.flatMap((tool) =>
		undescribed(schemaOf(tool), tool.definition.name),
	);
	expect(missing.filter((path) => !isLanguage(path))).toEqual([]);
});

test("the tools stay small, and their first sentences too", () => {
	for (const { definition } of chatTools) {
		const [first] = definition.description.split(". ");
		expect(first.length, definition.name).toBeLessThan(120);
	}
	const sent = JSON.stringify(
		chatTools.map((tool) => [
			tool.definition.name,
			tool.definition.description,
			schemaOf(tool),
		]),
	);
	// About four characters are a token.
	expect(sent.length / 4).toBeLessThan(5000);
});
