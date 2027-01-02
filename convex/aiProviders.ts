import { z } from "zod";
import {
	aiConnectionSchema,
	aiFeatureSchema,
	availableModelSchema,
	connectedModelSchema,
	createAiProviderSchema,
	listedAiProviderSchema,
	modelChoiceSchema,
	offeredModelSchema,
	savedConnectionSchema,
	updateAiProviderSchema,
} from "#/lib/schemas/ai-provider";
import { idField } from "#/lib/schemas/common/id";
import { checkConnection } from "./lib/ai/connections";
import {
	checkProvider,
	connectedModelOf,
	connectProvider,
	insertProvider,
	listProviders,
	offeredModels,
	reconnectProvider,
	removeProvider,
	requireProvider,
	saveConnection,
	saveVerification,
	setFeatureModels,
	updateProvider,
} from "./lib/ai/providers";
import {
	internalWorkspaceMutation,
	internalWorkspaceQuery,
	workspaceAction,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";

const providerArgs = z.object({ providerId: idField("aiProviders") });
const connectionArgs = z.object({ connection: aiConnectionSchema });
const lockedArgs = z.object({
	connection: savedConnectionSchema,
	verifiedAt: z.number().optional(),
});

export const list = workspaceQuery({
	allow: "ai.manage",
	args: {},
	returns: listedAiProviderSchema.array(),
	handler: (ctx) => listProviders(ctx, ctx.workspace),
});

/** The models of a feature, for everyone. None if it's off. */
export const offered = workspaceQuery({
	args: { feature: aiFeatureSchema },
	returns: offeredModelSchema.array(),
	handler: (ctx, { feature }) => offeredModels(ctx, ctx.workspace, feature),
});

/** What a connection offers, before it's saved. */
export const listModels = workspaceAction({
	allow: "ai.manage",
	args: connectionArgs,
	returns: availableModelSchema.array().nullable(),
	handler: (_ctx, { connection }) => checkConnection(connection),
});

export const create = workspaceAction({
	allow: "ai.manage",
	args: createAiProviderSchema,
	returns: z.null(),
	handler: async (ctx, values) => {
		await connectProvider(ctx, values);
		return null;
	},
});

export const reconnect = workspaceAction({
	allow: "ai.manage",
	args: providerArgs.extend(connectionArgs.shape),
	returns: z.null(),
	handler: async (ctx, { providerId, connection }) => {
		await reconnectProvider(ctx, providerId, connection);
		return null;
	},
});

export const check = workspaceAction({
	allow: "ai.manage",
	args: providerArgs,
	returns: availableModelSchema.array().nullable(),
	handler: (ctx, { providerId }) => checkProvider(ctx, providerId),
});

export const update = workspaceMutation({
	allow: "ai.manage",
	args: providerArgs.extend(updateAiProviderSchema.shape),
	returns: z.null(),
	handler: async (ctx, { providerId, ...changes }) => {
		const provider = await requireProvider(ctx, ctx.workspace, providerId);
		await updateProvider(ctx, ctx.workspace, provider, changes);
		return null;
	},
});

export const remove = workspaceMutation({
	allow: "ai.manage",
	args: providerArgs,
	returns: z.null(),
	handler: async (ctx, { providerId }) => {
		const provider = await requireProvider(ctx, ctx.workspace, providerId);
		await removeProvider(ctx, ctx.workspace, provider);
		return null;
	},
});

export const setModels = workspaceMutation({
	allow: "ai.manage",
	args: { feature: aiFeatureSchema, models: modelChoiceSchema.array().max(20) },
	returns: z.null(),
	handler: async (ctx, { feature, models }) => {
		await setFeatureModels(ctx, ctx.workspace, feature, models);
		return null;
	},
});

export const getConnection = internalWorkspaceQuery({
	allow: "ai.manage",
	args: providerArgs,
	returns: savedConnectionSchema,
	handler: (ctx, { providerId }) =>
		requireProvider(ctx, ctx.workspace, providerId),
});

/** For every member, because everyone may use the models. The key is still encrypted. */
export const getModel = internalWorkspaceQuery({
	args: providerArgs.extend({ model: z.string() }),
	returns: connectedModelSchema,
	handler: async (ctx, { providerId, model }) =>
		connectedModelOf(
			await requireProvider(ctx, ctx.workspace, providerId),
			model,
		),
});

export const insert = internalWorkspaceMutation({
	allow: "ai.manage",
	args: createAiProviderSchema.extend(lockedArgs.shape),
	returns: z.null(),
	handler: async (ctx, values) => {
		await insertProvider(ctx, ctx.workspace, values);
		return null;
	},
});

export const saveNewConnection = internalWorkspaceMutation({
	allow: "ai.manage",
	args: providerArgs.extend(lockedArgs.shape),
	returns: z.null(),
	handler: async (ctx, { providerId, ...values }) => {
		const provider = await requireProvider(ctx, ctx.workspace, providerId);
		await saveConnection(ctx, provider, values);
		return null;
	},
});

export const saveCheck = internalWorkspaceMutation({
	allow: "ai.manage",
	args: providerArgs.extend(lockedArgs.pick({ verifiedAt: true }).shape),
	returns: z.null(),
	handler: async (ctx, { providerId, verifiedAt }) => {
		const provider = await requireProvider(ctx, ctx.workspace, providerId);
		await saveVerification(ctx, provider, verifiedAt);
		return null;
	},
});
