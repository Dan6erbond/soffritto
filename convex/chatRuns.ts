import { z } from "zod";
import { errorCodeSchema } from "#/lib/errors";
import { modelChoiceSchema } from "#/lib/schemas/ai-provider";
import {
	chatIdSchema,
	chatRunIdSchema,
	listedPieceSchema,
} from "#/lib/schemas/chat";
import { attachmentTypeSchema } from "#/lib/schemas/file";
import {
	checkRun,
	claimRun,
	deletePieces,
	listPieces,
	requestStop,
	requireRun,
	savePiece as saveRunPiece,
	saveSummary as saveRunSummary,
	settleRun,
} from "./lib/chat_runs";
import {
	internalWorkspaceMutation,
	laterMutation,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";

/** What has been written of a running answer since the piece `after`. */
export const pieces = workspaceQuery({
	args: chatRunIdSchema.extend({ after: z.number() }),
	returns: listedPieceSchema.array(),
	handler: async (ctx, { runId, after }) => {
		const { run } = await requireRun(ctx, ctx.workspace, runId);
		return listPieces(ctx, run, after);
	},
});

/** Everyone who can read the chat can stop its answer. */
export const stop = workspaceMutation({
	args: chatRunIdSchema,
	returns: z.null(),
	handler: async (ctx, { runId }) => {
		const { run } = await requireRun(ctx, ctx.workspace, runId);
		await requestStop(ctx, run);
		return null;
	},
});

/** Null if the answer was claimed before. */
export const claim = internalWorkspaceMutation({
	args: chatRunIdSchema,
	returns: chatIdSchema
		.extend({
			model: modelChoiceSchema,
			contextWindow: z.number().optional(),
			canUseTools: z.boolean(),
			readable: attachmentTypeSchema.array(),
			needsTitle: z.boolean(),
			members: z.string().array(),
		})
		.nullable(),
	handler: (ctx, { runId }) => claimRun(ctx, ctx.workspace, runId),
});

/** Returns false once the answer should stop. */
export const savePiece = internalWorkspaceMutation({
	args: chatRunIdSchema.extend(listedPieceSchema.shape),
	returns: z.boolean(),
	handler: async (ctx, { runId, ...piece }) => {
		const { run } = await requireRun(ctx, ctx.workspace, runId);
		return saveRunPiece(ctx, run, piece);
	},
});

export const saveSummary = internalWorkspaceMutation({
	args: chatRunIdSchema.extend({ summary: z.string() }),
	returns: z.null(),
	handler: async (ctx, { runId, summary }) => {
		const { run } = await requireRun(ctx, ctx.workspace, runId);
		await saveRunSummary(ctx, run, summary);
		return null;
	},
});

export const settle = internalWorkspaceMutation({
	args: chatRunIdSchema.extend({ error: errorCodeSchema.optional() }),
	returns: z.null(),
	handler: async (ctx, { runId, error }) => {
		const { run } = await requireRun(ctx, ctx.workspace, runId);
		await settleRun(ctx, run, error);
		return null;
	},
});

export const checkAlive = laterMutation({
	args: chatRunIdSchema,
	returns: z.null(),
	handler: async (ctx, { runId }) => {
		await checkRun(ctx, runId);
		return null;
	},
});

export const deleteMorePieces = laterMutation({
	args: chatRunIdSchema,
	returns: z.null(),
	handler: async (ctx, { runId }) => {
		await deletePieces(ctx, runId);
		return null;
	},
});
