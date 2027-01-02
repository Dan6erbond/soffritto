import { z } from "zod";
import { listedActionSchema, toolCallSchema } from "#/lib/schemas/chat";
import { requireRun } from "./lib/chat_runs";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import { listActions, undoToolCall } from "./lib/undo";

/** What a tool call changed. */
export const list = workspaceQuery({
	args: toolCallSchema,
	returns: listedActionSchema.array(),
	handler: async (ctx, call) => {
		await requireRun(ctx, ctx.workspace, call.runId);
		return listActions(ctx, call);
	},
});

/** Everyone who can read the chat can undo what the AI did in it. */
export const undo = workspaceMutation({
	args: toolCallSchema,
	returns: z.null(),
	handler: async (ctx, call) => {
		await requireRun(ctx, ctx.workspace, call.runId);
		await undoToolCall(ctx, call);
		return null;
	},
});
