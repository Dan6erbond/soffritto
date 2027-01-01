import { type AnyTextAdapter, chat } from "@tanstack/ai";
import { webSearchTool } from "@tanstack/ai-openrouter/tools";
import { afterEach, expect, test, vi } from "vitest";
import {
	type AiConnection,
	type AiFeature,
	type AiModelKind,
	aiProviderTypeSchema,
} from "#/lib/schemas/ai-provider";
import { api, internal } from "./_generated/api";
import { adapterFor } from "./lib/ai/adapters";
import { OpenRouterAdapter } from "./lib/ai/openrouter";
import { seedWorkspace, setupConvex } from "./test.setup";

const {
	check,
	create,
	list,
	listModels,
	reconnect,
	remove,
	setModels,
	update,
} = api.aiProviders;

const KEY = "sk-only-for-tests-7890";
const model = {
	id: "small",
	kind: "text" as const,
	contextWindow: 1000,
	abilities: [],
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

/** Stands in for all providers. Returns the requests it got. */
function serveModels(
	answer: (url: string) => Response | Promise<Response> = () =>
		Response.json({ data: [], models: [] }),
) {
	const requests: { url: string; headers: Headers }[] = [];
	vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
		requests.push({ url, headers: new Headers(init?.headers) });
		return answer(url);
	});
	return requests;
}

const connectionOf = (type: AiConnection["type"]) =>
	(type === "ollama" || type === "openaiCompatible"
		? { type, baseUrl: "https://ai.example.com/v1", apiKey: KEY }
		: { type, apiKey: KEY }) as AiConnection;

async function seedProvider(
	connection: AiConnection = connectionOf("openai"),
	models = [model],
) {
	const t = setupConvex();
	const seed = await seedWorkspace(t);
	const workspaceId = seed.workspace._id;
	const requests = serveModels();
	await seed.owner.action(create, {
		workspaceId,
		name: "Mine",
		connection,
		models,
	});
	const [provider] = await seed.owner.query(list, { workspaceId });
	return {
		t,
		...seed,
		workspaceId,
		requests,
		provider,
		providerId: provider._id,
	};
}

test.each(
	aiProviderTypeSchema.options,
)("a model of %s gets an adapter with the saved key", async (type) => {
	const { member, workspace, workspaceId, provider } = await seedProvider(
		connectionOf(type),
	);
	expect(provider).toMatchObject({
		type,
		keyHint: "7890",
		verifiedAt: expect.any(Number),
	});

	// Members can use it, although they can't manage it.
	const adapter = await member.action(async (ctx) => {
		const { name, model } = await adapterFor(
			{ ...ctx, workspace, user: { id: "", username: "", role: "user" } },
			{ providerId: provider._id, model: "small" },
		);
		return { name, model };
	});
	expect(adapter.model).toBe("small");
	await expect(
		member.query(internal.aiProviders.getModel, {
			workspaceId,
			providerId: provider._id,
			model: "removed",
		}),
	).rejects.toThrow("ai_model_not_found");
});

test.each([
	[["pdfs"], "native"],
	[[], "cloudflare-ai"],
] as const)("OpenRouter gets a PDF and a web search, and never charges for reading (%s)", async (abilities, engine) => {
	const sent: { messages: unknown[]; plugins: unknown; tools: unknown[] }[] =
		[];
	vi.stubGlobal("fetch", async (request: Request) => {
		sent.push(await request.json());
		return new Response("data: [DONE]\n\n", {
			headers: { "content-type": "text/event-stream" },
		});
	});
	const adapter = new OpenRouterAdapter("x/a", {
		apiKey: KEY,
		readsPdfs: (abilities as readonly string[]).includes("pdfs"),
	});
	const pdf = { mimeType: "application/pdf", value: "JVBERi0=" };
	const answer = chat({
		adapter: adapter as AnyTextAdapter,
		threadId: "a",
		tools: [webSearchTool()],
		messages: [
			{
				role: "user",
				content: [{ type: "document", source: { type: "data", ...pdf } }],
			},
		],
	});
	for await (const _ of answer);
	expect(sent[0]).toMatchObject({
		plugins: [{ id: "file-parser", pdf: { engine } }],
		tools: [{ type: "openrouter:web_search" }],
		messages: [
			{
				content: [
					{
						type: "file",
						file: { file_data: "data:application/pdf;base64,JVBERi0=" },
					},
				],
			},
		],
	});
});

test("no query returns a key, not even an encrypted one", async () => {
	const { t, owner, workspaceId } = await seedProvider();

	const stored = await t.run((ctx) => ctx.db.query("aiProviders").first());
	expect(stored?.encryptedKey).toBeTruthy();
	expect(JSON.stringify(stored)).not.toContain(KEY);
	const listed = JSON.stringify(await owner.query(list, { workspaceId }));
	expect(listed).not.toContain(KEY);
	expect(listed).not.toContain(stored?.encryptedKey);
});

test("a key doesn't open in another workspace or for another address", async () => {
	const { t, owner, outsider, workspaceId, providerId, requests } =
		await seedProvider(connectionOf("openaiCompatible"));
	await outsider.mutation(api.workspaces.create, { name: "Elsewhere" });
	const [elsewhere] = await outsider.query(api.workspaces.list);
	await expect(
		outsider.action(check, { workspaceId: elsewhere._id, providerId }),
	).rejects.toThrow("ai_provider_not_found");
	const sent = requests.length;

	// Only someone with access to the database could do this.
	await t.run((ctx) =>
		ctx.db.patch(providerId, { baseUrl: "https://evil.example.com/v1" }),
	);
	await expect(
		owner.action(check, { workspaceId, providerId }),
	).rejects.toThrow('unexpected "aud" claim value');
	await t.run((ctx) =>
		ctx.db.patch(providerId, {
			baseUrl: "https://ai.example.com/v1",
			workspaceId: elsewhere._id,
		}),
	);
	await expect(
		outsider.action(check, { workspaceId: elsewhere._id, providerId }),
	).rejects.toThrow('unexpected "aud" claim value');
	expect(requests).toHaveLength(sent);
});

test("a rejected key isn't saved, and one that stops working is no longer verified", async () => {
	const { owner, workspaceId, providerId } = await seedProvider();
	const connection = connectionOf("gemini");
	const values = { workspaceId, connection, name: "Second", models: [model] };

	for (const status of [400, 401]) {
		serveModels(() => new Response("", { status }));
		await expect(owner.action(create, values)).rejects.toThrow(
			"ai_key_rejected",
		);
	}
	await expect(
		owner.action(check, { workspaceId, providerId }),
	).rejects.toThrow("ai_key_rejected");
	const providers = await owner.query(list, { workspaceId });
	expect(providers.map(({ name }) => name)).toEqual(["Mine"]);
	expect(providers[0].verifiedAt).toBeUndefined();
});

test("a provider that is down is saved as not verified, and keeps an earlier check", async () => {
	const { owner, workspaceId, providerId, provider } = await seedProvider();
	for (const answer of [
		() => new Response("", { status: 503 }),
		() => new Response("<html>"),
		() => new Response("", { status: 302 }),
		() => Promise.reject(new TypeError("offline")),
	]) {
		serveModels(answer);
		expect(await owner.action(check, { workspaceId, providerId })).toBeNull();
	}
	await owner.action(create, {
		workspaceId,
		name: "Down",
		connection: connectionOf("anthropic"),
		models: [model],
	});

	const [first, second] = await owner.query(list, { workspaceId });
	expect(first.verifiedAt).toBe(provider.verifiedAt);
	expect(second.verifiedAt).toBeUndefined();
});

test.each([
	"http://ai.example.com/v1",
	"https://localhost/v1",
	"https://ollama:11434/v1",
	"https://nas.local/v1",
	"https://192.168.1.5/v1",
	"https://0x7f.1/v1",
	"https://169.254.169.254/v1",
	"https://[::1]/v1",
	"https://[::ffff:10.0.0.1]/v1",
])("%s is refused, unless the installation allows it", async (baseUrl) => {
	const t = setupConvex();
	const { owner, workspace } = await seedWorkspace(t);
	const requests = serveModels();
	const args = {
		workspaceId: workspace._id,
		connection: { type: "ollama" as const, baseUrl },
	};

	await expect(owner.action(listModels, args)).rejects.toThrow(
		"ai_address_refused",
	);
	expect(requests).toEqual([]);

	vi.stubEnv("AI_ALLOW_PRIVATE_ADDRESSES", "true");
	expect(await owner.action(listModels, args)).toEqual([]);
	expect(requests[0].headers.has("Authorization")).toBe(false);
});

test("each provider's list turns into the same shape", async () => {
	const t = setupConvex();
	const { owner, workspace } = await seedWorkspace(t);
	const modelsOf = async (
		type: AiConnection["type"],
		answer: (url: string) => object,
	) => {
		serveModels((url) => Response.json(answer(url)));
		return owner.action(listModels, {
			workspaceId: workspace._id,
			connection: connectionOf(type),
		});
	};

	expect(
		await modelsOf("openai", () => ({
			data: [{ id: "whisper-1" }, { id: "gpt" }],
		})),
	).toEqual([
		{ id: "gpt", kind: "text" },
		{ id: "whisper-1", kind: "transcription" },
	]);
	expect(
		await modelsOf("groq", () => ({ data: [{ id: "a", context_window: 5 }] })),
	).toEqual([{ id: "a", contextWindow: 5, kind: "text" }]);
	expect(
		await modelsOf("grok", () => ({ data: [{ id: "a", context_length: 5 }] })),
	).toEqual([{ id: "a", contextWindow: 5, kind: "text" }]);
	expect(
		await modelsOf("anthropic", () => ({
			data: [
				{
					id: "a",
					max_input_tokens: 5,
					capabilities: {
						image_input: { supported: true },
						pdf_input: { supported: false },
					},
				},
				{ id: "b", max_input_tokens: null, capabilities: null },
			],
		})),
	).toEqual([
		{
			id: "a",
			contextWindow: 5,
			abilities: ["photos", "tools"],
			kind: "text",
		},
		{ id: "b", kind: "text" },
	]);
	expect(
		await modelsOf("gemini", () => ({
			models: [
				{
					name: "models/a",
					inputTokenLimit: 5,
					supportedGenerationMethods: ["generateContent"],
				},
				{ name: "models/b", supportedGenerationMethods: ["embedContent"] },
			],
		})),
	).toEqual([{ id: "a", contextWindow: 5, kind: "text" }]);
	expect(
		await modelsOf("mistral", () => ({
			data: [
				{
					id: "a",
					max_context_length: 5,
					capabilities: { completion_chat: true, function_calling: true },
				},
				{ id: "embed", capabilities: { completion_chat: false } },
			],
		})),
	).toEqual([
		{ id: "a", contextWindow: 5, abilities: ["tools"], kind: "text" },
	]);

	const listed = (id: string, input: string[], output: string) => ({
		id,
		context_length: output === "text" ? 5 : 0,
		architecture: { input_modalities: input, output_modalities: [output] },
		supported_parameters: ["tools"],
	});
	expect(
		await modelsOf("openrouter", (url) => ({
			data: url.endsWith("/user")
				? [
						listed("x/a", ["text", "image", "file"], "text"),
						listed("x/a:batch", ["text"], "text"),
						listed("x/draw", ["text"], "image"),
					]
				: [listed("x/listen", ["audio"], "transcription")],
		})),
	).toEqual([
		{
			id: "x/a",
			contextWindow: 5,
			abilities: ["photos", "pdfs", "tools", "search"],
			kind: "text",
		},
		{ id: "x/listen", abilities: [], kind: "transcription" },
	]);
});

test("a feature is off until it has a model, and again without its last one", async () => {
	const { owner, member, workspaceId, providerId } = await seedProvider(
		undefined,
		[model, { ...model, id: "large" }],
	);
	const small = { providerId, model: "small" };
	const large = { providerId, model: "large" };
	const features = async () =>
		(await member.query(api.workspaces.list))[0].aiFeatures;
	const pick = (models: (typeof small)[], feature: AiFeature = "chat") =>
		owner.mutation(setModels, { workspaceId, feature, models });

	expect(await features()).toBeUndefined();
	await pick([large, small]);
	await pick([large], "suggestions");
	expect(await features()).toEqual({
		chat: { models: [large, small] },
		suggestions: { models: [large] },
	});
	await owner.mutation(update, { workspaceId, providerId, name: "Renamed" });
	expect((await features())?.chat?.models).toEqual([large, small]);

	await owner.mutation(update, { workspaceId, providerId, models: [model] });
	expect(await features()).toEqual({ chat: { models: [small] } });
	await expect(pick([small, large])).rejects.toThrow("ai_model_not_found");
	await expect(pick([small], "transcription")).rejects.toThrow(
		"ai_model_not_found",
	);

	await pick([]);
	expect(await features()).toEqual({});
	await pick([small]);
	await owner.mutation(remove, { workspaceId, providerId });
	expect(await features()).toEqual({});
	expect(await owner.query(list, { workspaceId })).toEqual([]);
});

test("a new address drops the old key", async () => {
	const { owner, workspaceId, providerId, requests } = await seedProvider(
		connectionOf("openaiCompatible"),
	);
	await owner.action(reconnect, {
		workspaceId,
		providerId,
		connection: {
			type: "openaiCompatible",
			baseUrl: "https://other.example.com/v1/",
		},
	});

	const [provider] = await owner.query(list, { workspaceId });
	expect(provider.baseUrl).toBe("https://other.example.com/v1");
	expect(provider.keyHint).toBeUndefined();
	expect(requests.at(-1)?.url).toBe("https://other.example.com/v1/models");
	expect(requests.at(-1)?.headers.has("Authorization")).toBe(false);
	await expect(
		owner.action(reconnect, {
			workspaceId,
			providerId,
			connection: connectionOf("openai"),
		}),
	).rejects.toThrow("ai_provider_not_found");
});

test("a model for text needs its context window, one for dictation doesn't", async () => {
	const { owner, workspaceId, providerId } = await seedProvider();
	const save = (kind: AiModelKind) =>
		owner.mutation(update, {
			workspaceId,
			providerId,
			models: [{ id: "a", kind, abilities: [] }],
		});

	await expect(save("text")).rejects.toThrow("ai_context_window_missing");
	await save("transcription");
});

test("only owners manage providers", async () => {
	const { t, member, outsider, workspaceId, providerId, requests } =
		await seedProvider();
	const connection = connectionOf("openai");
	const sent = requests.length;

	for (const [user, code] of [
		[member, "not_allowed"],
		[outsider, "workspace_not_found"],
		[t, "not_signed_in"],
	] as const) {
		for (const call of [
			() => user.query(list, { workspaceId }),
			() => user.action(listModels, { workspaceId, connection }),
			() =>
				user.action(create, {
					workspaceId,
					connection,
					name: "Theirs",
					models: [model],
				}),
			() => user.action(check, { workspaceId, providerId }),
			() => user.action(reconnect, { workspaceId, providerId, connection }),
			() => user.mutation(update, { workspaceId, providerId, name: "Theirs" }),
			() => user.mutation(remove, { workspaceId, providerId }),
			() =>
				user.mutation(setModels, { workspaceId, feature: "chat", models: [] }),
		]) {
			await expect(call()).rejects.toThrow(code);
		}
	}
	expect(requests).toHaveLength(sent);
});
