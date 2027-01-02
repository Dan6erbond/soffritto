/// <reference types="vite/client" />
import aggregate from "@convex-dev/aggregate/test";
import migrations from "@convex-dev/migrations/test";
import workflow from "@convex-dev/workflow/test";
import { convexTest } from "convex-test";
import { vi } from "vitest";
import type { AiAbility } from "#/lib/schemas/ai-provider";
import type { Language } from "#/lib/schemas/common/localized";
import { signUpRequestSchema } from "#/lib/schemas/user";
import type de from "../e2e/open-tandoor-data/de.json";
import type en from "../e2e/open-tandoor-data/en.json";
import historySchema from "../node_modules/@convex-dev/table-history/src/component/schema";
import { api, components } from "./_generated/api";
import authSchema from "./betterAuth/schema";
import { createAuth } from "./lib/auth";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const authModules = import.meta.glob("./betterAuth/**/*.ts");

const historyModules = import.meta.glob(
	"../node_modules/@convex-dev/table-history/src/component/**/*.ts",
);

/** A new, empty Convex with our tables and components. */
export function setupConvex() {
	const t = convexTest(schema, modules);
	t.registerComponent("betterAuth", authSchema, authModules);
	t.registerComponent("history", historySchema, historyModules);
	workflow.register(t);
	aggregate.register(t);
	migrations.register(t);
	return t;
}

type TestConvex = ReturnType<typeof setupConvex>;

const password = "correct-horse-battery";

/** A client that acts as whoever `enter` signs in. */
async function clientOf(
	t: TestConvex,
	enter: (
		api: ReturnType<typeof createAuth>["api"],
	) => Promise<{ user: { id: string }; token: string | null } | null>,
) {
	const identity = await t.action(async (ctx) => {
		const entered = await enter(createAuth(ctx).api);
		if (!entered) throw new Error("Nobody signed in");
		const { user, token } = entered;
		const session = await ctx.runQuery(components.betterAuth.adapter.findOne, {
			model: "session",
			where: [{ field: "token", value: token }],
		});
		// The two claims of the token that Better Auth gives the browser.
		return { subject: user.id, sessionId: session._id };
	});
	return t.withIdentity(identity);
}

/**
 * Signs a new user up through our auth, as the app does, and returns a client that
 * acts as them. Tests create their data this way: by calling our functions, never by
 * writing to tables.
 */
export function signUp(t: TestConvex, username: string) {
	const email = `${username}@example.com`;
	const body = signUpRequestSchema.parse({ username, email, password });
	return clientOf(t, (api) => api.signUpEmail({ body }));
}

/** For tests that let so much time pass that everyone is signed out. */
export function signIn(t: TestConvex, username: string) {
	const body = { username, password };
	return clientOf(t, (api) => api.signInUsername({ body }));
}

/** A workspace with an owner and a member, and someone who doesn't belong to it. */
export async function seedWorkspace(t: TestConvex) {
	const [owner, member, outsider] = await Promise.all(
		["olga", "milo", "otto"].map((username) => signUp(t, username)),
	);
	await owner.mutation(api.workspaces.create, { name: "Our Kitchen" });
	const [workspace] = await owner.query(api.workspaces.list);
	const { _id: workspaceId } = workspace;
	const token = await owner.mutation(api.invites.create, { workspaceId });
	await member.mutation(api.invites.accept, { token });
	return { workspace, owner, member, outsider };
}

/** Answers downloads of foods with these files. An error stands for a server that is down. */
export function serveFoods(
	files: Record<Language, typeof en | typeof de> | "error",
) {
	vi.stubGlobal("fetch", async (url: string) => {
		if (files === "error") return new Response("", { status: 503 });
		return Response.json(files[url.endsWith("/de.json") ? "de" : "en"]);
	});
}

/** Runs a job that was just started, with all its steps. Needs `vi.useFakeTimers()`. */
export async function finishJob(t: TestConvex) {
	await t.finishAllScheduledFunctions(vi.runAllTimers);
}

/** One answer of the AI: its words, its tool calls, or the status of a refusal. */
type ScriptedCall = { tool: string; args: object };
type Scripted = (string | ScriptedCall)[] | number;

/**
 * Stands in for an AI provider that writes these answers, one per call. A word that is
 * "…" stops there until the call is cancelled. Returns what the AI was sent.
 */
export function serveAi(...answers: Scripted[]) {
	const calls: {
		messages: { role: string; content: string }[];
		tools?: { function: { name: string; parameters: unknown } }[];
	}[] = [];
	vi.stubGlobal(
		"fetch",
		async (url: string | URL | Request, init?: RequestInit) => {
			const request = new Request(url, init);
			if (request.url.endsWith("/models")) return Response.json({ data: [] });
			calls.push(await request.json());
			const answer = answers.shift() ?? ["ok"];
			if (typeof answer === "number") {
				return Response.json({ error: { message: "no" } }, { status: answer });
			}
			return new Response(eventsOf(answer, init?.signal ?? request.signal), {
				headers: { "Content-Type": "text/event-stream" },
			});
		},
	);
	return calls;
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

function eventsOf(answer: (string | ScriptedCall)[], signal: AbortSignal) {
	const encoder = new TextEncoder();
	const event = (data: unknown) =>
		encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
	const choice = (delta: object, finish_reason: string | null = null) =>
		event({
			id: "1",
			object: "chat.completion.chunk",
			model: "m",
			choices: [{ index: 0, delta, finish_reason }],
		});
	return new ReadableStream({
		async start(stream) {
			for (const [index, content] of answer.entries()) {
				if (typeof content !== "string") {
					const { tool, args } = content;
					const call = { name: tool, arguments: JSON.stringify(args) };
					const id = `call_${crypto.randomUUID()}`;
					const tool_calls = [{ index, id, type: "function", function: call }];
					stream.enqueue(choice({ role: "assistant", tool_calls }));
					continue;
				}
				if (content === "…") {
					while (!signal.aborted) await sleep(10);
					stream.error(signal.reason);
					return;
				}
				stream.enqueue(choice({ role: "assistant", content }));
			}
			const isCalling = answer.some((part) => typeof part !== "string");
			stream.enqueue(choice({}, isCalling ? "tool_calls" : "stop"));
			stream.enqueue(
				event({
					id: "1",
					object: "chat.completion.chunk",
					model: "m",
					choices: [],
					usage: {
						prompt_tokens: 900,
						completion_tokens: 5,
						total_tokens: 905,
					},
				}),
			);
			stream.enqueue(encoder.encode("data: [DONE]\n\n"));
			stream.close();
		},
	});
}

/** A workspace that has picked the model "small" for its chats, but not "other". */
export async function seedAi(
	t: TestConvex,
	contextWindow = 100_000,
	abilities: AiAbility[] = ["tools"],
) {
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	serveAi();
	await seed.owner.action(api.aiProviders.create, {
		workspaceId,
		name: "Mine",
		connection: {
			type: "openaiCompatible",
			baseUrl: "https://ai.example.com/v1",
			apiKey: "sk-only-for-tests-7890",
		},
		models: [
			{ id: "small", kind: "text", contextWindow, abilities },
			{ id: "other", kind: "text", contextWindow, abilities: [] },
		],
	});
	const [{ _id: providerId }] = await seed.owner.query(api.aiProviders.list, {
		workspaceId,
	});
	const model = { providerId, model: "small" };
	await seed.owner.mutation(api.aiProviders.setModels, {
		workspaceId,
		feature: "chat",
		models: [model],
	});
	return { ...seed, workspaceId, model };
}
