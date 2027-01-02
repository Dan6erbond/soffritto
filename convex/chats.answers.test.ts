import { runPersistenceConformance } from "@tanstack/ai-persistence/testkit";
import { afterEach, expect, test, vi } from "vitest";
import {
	messagesOfChunks,
	parseChunks,
	runState,
	shownMessages,
} from "#/lib/chats";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { convexPersistence } from "./lib/ai/persistence";
import { finishJob, seedAi, serveAi, setupConvex, signUp } from "./test.setup";

const answer = api.chatAnswers.write;
const { get, messages, send } = api.chats;
const { pieces, stop } = api.chatRuns;

const timeZone = "Europe/Zurich";
const firstPage = { paginationOpts: { numItems: 50, cursor: null } };

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

async function seedChat(contextWindow?: number) {
	const t = setupConvex();
	const seed = await seedAi(t, contextWindow);
	const { workspaceId, member, model } = seed;

	/** Sends a message as someone, and waits for its answer. */
	async function ask(text: string, chatId?: Id<"chats">, who = member) {
		const sent = await who.mutation(send, {
			workspaceId,
			chatId,
			text,
			model,
			timeZone,
		});
		await who.action(answer, { workspaceId, runId: sent.runId });
		return sent.chatId;
	}
	const open = (chatId: Id<"chats">) =>
		member.query(get, { workspaceId, chatId });
	async function read(chatId: Id<"chats">) {
		const { page } = await member.query(messages, {
			workspaceId,
			chatId,
			...firstPage,
		});
		return page.reverse();
	}
	const textsOf = async (chatId: Id<"chats">) =>
		shownMessages((await read(chatId)).map(({ message }) => message)).map(
			({ parts }) =>
				parts
					.map((part) => (part.type === "text" ? part.content : part.type))
					.join(),
		);
	return { t, ...seed, ask, open, read, textsOf };
}

test("the AI reads how the mentioned records are now, and nobody else's", async () => {
	const { t, member, workspaceId, ask, textsOf } = await seedChat();
	const id = await member.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Garlic" },
		category: "produce",
	});
	const nora = await signUp(t, "nora");
	await nora.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [elsewhere] = await nora.query(api.workspaces.list);
	const foreign = await nora.mutation(api.ingredients.create, {
		workspaceId: elsewhere._id,
		name: { en: "Truffle" },
		category: "produce",
	});
	const calls = serveAi(["Yes."], ["Garlic"], ["Sure."]);
	const text = `Is [Garlic](soffritto://ingredients/${id}) like [Secret](soffritto://ingredients/${foreign})?`;
	const chatId = await ask(text);
	const read = calls[0].messages.at(-1)?.content;
	expect(read).toContain(`"_id":"${id}"`);
	expect(read).toContain('"category":"produce"');
	expect(read).toContain('{"name":"Secret","isGone":true}');
	expect(read).not.toContain("Truffle");
	expect(read?.endsWith(text)).toBe(true);

	// Only the link is saved, and older questions don't bring their facts again.
	expect(await textsOf(chatId)).toEqual([text, "Yes."]);
	await ask("Really?", chatId);
	expect(JSON.stringify(calls.at(-1)?.messages.slice(1))).not.toContain(
		"Mentioned ingredient",
	);
});

test("a message gets an answer, and the chat a title", async () => {
	const { ask, open, read, textsOf } = await seedChat();
	const calls = serveAi(["Try ", "a risotto."], ["Rice ideas"]);
	const chatId = await ask("What can I do with rice?");

	expect(await textsOf(chatId)).toEqual([
		"What can I do with rice?",
		"Try a risotto.",
	]);
	const chat = await open(chatId);
	expect(chat).toMatchObject({
		title: "Rice ideas",
		creator: { username: "milo" },
	});
	expect(chat?.lastRun && runState(chat.lastRun)).toBe("done");
	const [question, reply] = await read(chatId);
	expect(question.author?.username).toBe("milo");
	expect(reply.author).toBeUndefined();

	const [{ messages: sent }] = calls;
	expect(sent.at(-1)?.content).toMatch(
		/^\[milo, \w+, .+ at \d\d:\d\d\]\nWhat can I do with rice\?$/,
	);
	const known = sent.map(({ content }) => content).join("\n");
	expect(known).toContain("Workspace: Our Kitchen");
	expect(known).toContain("Members: olga, milo");
});

test("the AI knows who wrote each message, and when it was there", async () => {
	vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T16:05:40Z") });
	const { ask, owner, read } = await seedChat();
	const calls = serveAi(["Hello."], ["A title"], ["Noted."]);
	const chatId = await ask("I like dill");
	vi.setSystemTime(new Date("2026-12-31T23:30:00Z"));
	await ask("I don't", chatId, owner);
	expect(calls[2].messages.slice(-3).map(({ content }) => content)).toEqual([
		"[milo, Thursday, December 31, 2026 at 17:05]\nI like dill",
		"Hello.",
		"[olga, Friday, January 1, 2027 at 00:30]\nI don't",
	]);
	const names = (await read(chatId)).map(({ author }) => author?.username);
	expect(names).toEqual(["milo", undefined, "olga", undefined]);
});

test("a running answer can be watched and stopped by others, and keeps its text", async () => {
	const { member, owner, workspaceId, model, textsOf, open, ask } =
		await seedChat();
	const calls = serveAi(["First ", "words", "…"], ["Going on."]);
	const { chatId, runId } = await member.mutation(send, {
		workspaceId,
		text: "Tell me a lot",
		model,
		timeZone,
	});
	const writing = member.action(answer, { workspaceId, runId });

	const watched = () => owner.query(pieces, { workspaceId, runId, after: 0 });
	await vi.waitFor(async () => {
		const chunks = (await watched()).flatMap(({ chunks }) =>
			parseChunks(chunks),
		);
		expect(messagesOfChunks(chunks)).toMatchObject([
			{ parts: [{ type: "text", content: "First words" }] },
		]);
	});
	await expect(
		owner.mutation(send, {
			workspaceId,
			chatId,
			text: "Me too",
			model,
			timeZone,
		}),
	).rejects.toThrow("chat_answer_running");

	await owner.mutation(stop, { workspaceId, runId });
	await writing;
	const chat = await open(chatId);
	expect(chat?.lastRun && runState(chat.lastRun)).toBe("stopped");
	expect(await textsOf(chatId)).toEqual(["Tell me a lot", "First words"]);
	expect(await watched()).toEqual([]);

	await ask("Go on", chatId);
	const { messages: sent } = calls[calls.length - 1];
	expect(sent.map(({ content }) => content)).toContain("First words");
}, 15_000);

test.each([
	[401, "ai_key_rejected"],
	[404, "ai_model_not_found"],
	[402, "ai_quota_used_up"],
	[400, "ai_answer_failed"],
])("status %i of the provider says what is wrong", async (status, code) => {
	const { ask, open, member, workspaceId, model, textsOf } = await seedChat();
	serveAi(status);
	const chatId = await ask("Hello?");
	expect((await open(chatId))?.lastRun?.error).toBe(code);

	// The same question again, without asking it twice.
	serveAi(["Hi!"]);
	const { runId } = await member.mutation(send, {
		workspaceId,
		chatId,
		model,
		timeZone,
	});
	await member.action(answer, { workspaceId, runId });
	expect(await textsOf(chatId)).toEqual(["Hello?", "Hi!"]);
	await expect(
		member.mutation(send, { workspaceId, chatId, model, timeZone }),
	).rejects.toThrow("chat_not_found");
});

test("an answer that nobody writes is marked as interrupted", async () => {
	vi.useFakeTimers();
	const { t, member, workspaceId, model, open, textsOf } = await seedChat();
	const { chatId, runId } = await member.mutation(send, {
		workspaceId,
		text: "Hello?",
		model,
		timeZone,
	});
	vi.advanceTimersByTime(31_000);
	await finishJob(t);
	expect((await open(chatId))?.lastRun?.error).toBe("ai_answer_interrupted");
	expect(await textsOf(chatId)).toEqual(["Hello?"]);
	// Its action comes too late.
	const calls = serveAi();
	await member.action(answer, { workspaceId, runId });
	expect(calls).toEqual([]);
});

test("a long chat is shortened for the AI, but not for people", async () => {
	const { ask, read, textsOf } = await seedChat(1000);
	const long = "garlic ".repeat(300);
	const calls = serveAi(["One."], ["A title"], ["They like garlic."], ["Two."]);
	const chatId = await ask(long);
	await ask("And now?", chatId);

	const sent = calls[calls.length - 1].messages.map(({ content }) => content);
	expect(sent.join("\n")).toContain("They like garlic.");
	expect(sent.join("\n")).not.toContain(long);
	expect(sent.at(-1)).toMatch(/^\[milo, .+\]\nAnd now\?$/);
	expect(await textsOf(chatId)).toEqual([
		long.trim(),
		"One.",
		"And now?",
		"Two.",
	]);
	const rows = await read(chatId);
	expect(rows.map(({ run }) => run?.summary)).toEqual([
		undefined,
		undefined,
		undefined,
		"They like garlic.",
	]);
});

// The suite makes up its own ids of chats, and every chat has its own stores.
runPersistenceConformance(
	"Convex",
	async () => {
		const { member, workspaceId, workspace, model } = await seedChat();
		const chats = new Map<string, ReturnType<typeof convexPersistence>>();
		async function storesOf(thread: string) {
			const known = chats.get(thread);
			if (known) return known.stores;
			const ids = await member.mutation(send, {
				workspaceId,
				text: "-",
				model,
				timeZone,
			});
			const persistence = convexPersistence(
				{
					runQuery: member.query,
					runMutation: member.mutation,
					workspace,
				} as never,
				ids,
			);
			await persistence.stores.messages.saveThread(thread, []);
			chats.set(thread, persistence);
			return persistence.stores;
		}
		return {
			stores: {
				messages: {
					loadThread: async (thread) =>
						(await storesOf(thread)).messages.loadThread(thread),
					saveThread: async (thread, transcript) =>
						(await storesOf(thread)).messages.saveThread(thread, transcript),
				},
				metadata: {
					get: async (...entry) => (await storesOf("")).metadata.get(...entry),
					set: async (...entry) => (await storesOf("")).metadata.set(...entry),
					delete: async (...entry) =>
						(await storesOf("")).metadata.delete(...entry),
				},
			},
		};
	},
	{
		checks: ["messages.metadata"],
		skip: [
			"runs",
			"interrupts",
			"activities",
			"generationRuns",
			"artifacts",
			"blobs",
		],
	},
);
