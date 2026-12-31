import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { seedAi, serveAi, setupConvex, signUp } from "./test.setup";

const answer = api.chatAnswers.write;
const { get, list, messages, pickModel, send } = api.chats;
const { pieces, stop } = api.chatRuns;

const firstPage = { paginationOpts: { numItems: 10, cursor: null } };
const timeZone = "UTC";

async function seedOpenChat() {
	const t = setupConvex();
	const seed = await seedAi(t);
	const { member, workspaceId, model } = seed;
	const ids = await member.mutation(send, {
		workspaceId,
		text: "Hi",
		model,
		timeZone,
	});
	return { t, ...seed, ...ids };
}

test("everyone in the workspace sees its chats", async () => {
	const { owner, workspaceId, chatId } = await seedOpenChat();
	const { page } = await owner.query(list, { workspaceId, ...firstPage });
	expect(page).toEqual([{ _id: chatId, title: "Hi" }]);
});

test("outsiders can't read, write, watch or stop", async () => {
	const { outsider, workspaceId, chatId, runId, model } = await seedOpenChat();
	const refused = [
		outsider.query(list, { workspaceId, ...firstPage }),
		outsider.query(get, { workspaceId, chatId }),
		outsider.query(messages, { workspaceId, chatId, ...firstPage }),
		outsider.query(pieces, { workspaceId, runId, after: 0 }),
		outsider.query(api.aiProviders.offered, { workspaceId, feature: "chat" }),
		outsider.mutation(send, {
			workspaceId,
			chatId,
			text: "Hi",
			model,
			timeZone,
		}),
		outsider.mutation(pickModel, { workspaceId, model }),
		outsider.mutation(stop, { workspaceId, runId }),
		outsider.action(answer, { workspaceId, runId }),
	];
	await Promise.all(
		refused.map((call) => expect(call).rejects.toThrow("workspace_not_found")),
	);
});

test("each person keeps the model that they picked last", async () => {
	const { owner, member, workspaceId, model } = await seedOpenChat();
	await member.mutation(pickModel, { workspaceId, model });
	const [mine] = await member.query(api.workspaces.list);
	expect(mine.chatModel).toEqual(model);
	const [theirs] = await owner.query(api.workspaces.list);
	expect(theirs.chatModel).toBeUndefined();
	await expect(
		member.mutation(pickModel, {
			workspaceId,
			model: { ...model, model: "unknown" },
		}),
	).rejects.toThrow("ai_model_not_found");
});

test("a chat of another workspace doesn't exist, even for its members", async () => {
	const { t, chatId, runId, model } = await seedOpenChat();
	const nora = await signUp(t, "nora");
	await nora.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [{ _id: workspaceId }] = await nora.query(api.workspaces.list);
	expect(await nora.query(get, { workspaceId, chatId })).toBeNull();
	const refused = [
		nora.query(messages, { workspaceId, chatId, ...firstPage }),
		nora.query(pieces, { workspaceId, runId, after: 0 }),
		nora.mutation(stop, { workspaceId, runId }),
		nora.action(answer, { workspaceId, runId }),
	];
	await Promise.all(
		refused.map((call) => expect(call).rejects.toThrow("chat_not_found")),
	);
	// Nor can it use the key of another workspace.
	await expect(
		nora.mutation(send, { workspaceId, text: "Hi", model, timeZone }),
	).rejects.toThrow("ai_model_not_found");
});

test("only whoever asked can have the answer written", async () => {
	const { owner, workspaceId, runId } = await seedOpenChat();
	const calls = serveAi();
	await expect(owner.action(answer, { workspaceId, runId })).rejects.toThrow(
		"not_allowed",
	);
	expect(calls).toEqual([]);
});

test("only the models for chats can be picked", async () => {
	const { member, workspaceId, model } = await seedOpenChat();
	const offered = await member.query(api.aiProviders.offered, {
		workspaceId,
		feature: "chat",
	});
	expect(offered).toEqual([{ ...model, provider: "Mine", readable: [] }]);
	await expect(
		member.mutation(send, {
			workspaceId,
			text: "Hi",
			model: { ...model, model: "other" },
			timeZone,
		}),
	).rejects.toThrow("ai_model_not_found");
});
