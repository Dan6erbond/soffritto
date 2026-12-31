import { isEqual, omit, pickBy } from "es-toolkit";
import type { z } from "zod";
import { defaultModel, isSameModel, modelsFor } from "#/lib/ai/default-model";
import type {
	AiConnection,
	AiTask,
	AvailableModel,
	createAiProviderSchema,
	ListedAiProvider,
	ModelChoice,
	OfferedModel,
	SavedConnection,
	updateAiProviderSchema,
} from "#/lib/schemas/ai-provider";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { Reader, WorkspaceActionCtx, Writer } from "../context";
import { fail } from "../errors";
import { updateWorkspace } from "../workspaces";
import { checkConnection, lockConnection, openConnection } from "./connections";

const providersOf = (ctx: Reader, workspace: Doc<"workspaces">) =>
	ctx.db
		.query("aiProviders")
		.withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspace._id))
		.take(50);

export async function listProviders(
	ctx: Reader,
	workspace: Doc<"workspaces">,
): Promise<ListedAiProvider[]> {
	const providers = await providersOf(ctx, workspace);
	return providers.map((provider) => ({
		_id: provider._id,
		type: provider.type,
		name: provider.name,
		models: provider.models,
		baseUrl: "baseUrl" in provider ? provider.baseUrl : undefined,
		keyHint: provider.keyHint,
		verifiedAt: provider.verifiedAt,
	}));
}

/** What members can pick for a task. Leaves out everything about the connection. */
export async function offeredModels(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	task: AiTask,
): Promise<OfferedModel[]> {
	const providers = await providersOf(ctx, workspace);
	const automatic = defaultModel(providers, workspace.aiDefaults ?? {}, task);
	return providers.flatMap((provider) =>
		modelsFor([provider], task).map((choice) => ({
			...choice,
			provider: provider.name,
			isDefault: automatic !== undefined && isSameModel(choice, automatic),
		})),
	);
}

/** Fails the same way for an unknown provider and for one of another workspace. */
export async function requireProvider(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	providerId: Id<"aiProviders">,
) {
	const provider = await ctx.db.get("aiProviders", providerId);
	if (provider?.workspaceId !== workspace._id) fail("ai_provider_not_found");
	return provider;
}

/** For an action, which opens the key. A model that isn't picked any more fails. */
export function connectionOf(
	provider: Doc<"aiProviders">,
	model?: string,
): SavedConnection {
	if (model && !provider.models.some(({ id }) => id === model)) {
		fail("ai_model_not_found");
	}
	return provider;
}

export function insertProvider(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{
		connection,
		...values
	}: Pick<Doc<"aiProviders">, "name" | "models" | "verifiedAt"> & {
		connection: SavedConnection;
	},
) {
	return ctx.db.insert("aiProviders", {
		...values,
		...connection,
		workspaceId: workspace._id,
	});
}

/** Clears the defaults that point to a model which is gone or no longer allowed. */
async function dropLostDefaults(ctx: Writer, workspace: Doc<"workspaces">) {
	const { aiDefaults = {} } = workspace;
	const providers = await providersOf(ctx, workspace);
	const kept = pickBy(
		aiDefaults,
		(choice, task) =>
			choice !== undefined &&
			modelsFor(providers, task as AiTask).some((model) =>
				isSameModel(model, choice),
			),
	);
	if (isEqual(kept, aiDefaults)) return;
	await updateWorkspace(ctx, workspace, { aiDefaults: kept });
}

export async function updateProvider(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	provider: Doc<"aiProviders">,
	changes: z.output<typeof updateAiProviderSchema>,
) {
	await ctx.db.patch("aiProviders", provider._id, changes);
	await dropLostDefaults(ctx, workspace);
}

/** A key can't be archived, because people remove it to be rid of it. */
export async function removeProvider(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	provider: Doc<"aiProviders">,
) {
	await ctx.db.delete("aiProviders", provider._id);
	await dropLostDefaults(ctx, workspace);
}

export function saveConnection(
	ctx: Writer,
	provider: Doc<"aiProviders">,
	{
		connection,
		verifiedAt,
	}: { connection: SavedConnection; verifiedAt?: number },
) {
	// Another type would have other models.
	if (connection.type !== provider.type) fail("ai_provider_not_found");
	return ctx.db.patch("aiProviders", provider._id, {
		// A server without a key has none left of the old one.
		encryptedKey: undefined,
		keyHint: undefined,
		...connection,
		verifiedAt,
	});
}

export function saveVerification(
	ctx: Writer,
	provider: Doc<"aiProviders">,
	verifiedAt: number | undefined,
) {
	return ctx.db.patch("aiProviders", provider._id, { verifiedAt });
}

/** Without a choice, the task goes back to the automatic one. */
export async function setDefaultModel(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	task: AiTask,
	choice: ModelChoice | null,
) {
	const { aiDefaults = {} } = workspace;
	if (!choice) {
		return updateWorkspace(ctx, workspace, {
			aiDefaults: omit(aiDefaults, [task]),
		});
	}
	const provider = await requireProvider(ctx, workspace, choice.providerId);
	if (
		!modelsFor([provider], task).some((model) => isSameModel(model, choice))
	) {
		fail("ai_model_not_found");
	}
	await updateWorkspace(ctx, workspace, {
		aiDefaults: { ...aiDefaults, [task]: choice },
	});
}

/** Tests the key before it saves anything, also if the page has done so already. */
async function verifyAndLock(
	{ workspace }: WorkspaceActionCtx,
	connection: AiConnection,
) {
	const models = await checkConnection(connection);
	return {
		connection: await lockConnection(workspace._id, connection),
		verifiedAt: models ? Date.now() : undefined,
	};
}

export async function connectProvider(
	ctx: WorkspaceActionCtx,
	{ connection, ...values }: z.output<typeof createAiProviderSchema>,
) {
	await ctx.runMutation(internal.aiProviders.insert, {
		workspaceId: ctx.workspace._id,
		...values,
		...(await verifyAndLock(ctx, connection)),
	});
}

export async function reconnectProvider(
	ctx: WorkspaceActionCtx,
	providerId: Id<"aiProviders">,
	connection: AiConnection,
) {
	await ctx.runMutation(internal.aiProviders.saveNewConnection, {
		workspaceId: ctx.workspace._id,
		providerId,
		...(await verifyAndLock(ctx, connection)),
	});
}

/** Tests a saved provider, and returns the models it has. Null if it gave no list. */
export async function checkProvider(
	ctx: WorkspaceActionCtx,
	providerId: Id<"aiProviders">,
): Promise<AvailableModel[] | null> {
	const provider = { workspaceId: ctx.workspace._id, providerId };
	const saved: SavedConnection = await ctx.runQuery(
		internal.aiProviders.getConnection,
		provider,
	);
	const save = (verifiedAt?: number) =>
		ctx.runMutation(internal.aiProviders.saveCheck, {
			...provider,
			verifiedAt,
		});
	const connection = await openConnection(ctx.workspace._id, saved);
	try {
		const models = await checkConnection(connection);
		// One that is briefly down keeps the key that worked before.
		if (models) await save(Date.now());
		return models;
	} catch (error) {
		// The list has to show that the key doesn't work any more.
		await save();
		throw error;
	}
}
