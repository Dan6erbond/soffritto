import { chat, maxIterations, type StreamChunk } from "@tanstack/ai";
import { withPersistence } from "@tanstack/ai-persistence";
import type { z } from "zod";
import type { ErrorCode } from "#/lib/errors";
import type { AiProviderType, ModelChoice } from "#/lib/schemas/ai-provider";
import type { AttachmentType } from "#/lib/schemas/file";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import type { WorkspaceActionCtx } from "../context";
import { adapterFor } from "./adapters";
import { answerOnLastTurn } from "./agent";
import { type ConvexTool, changeCounter, serverTool } from "./convex_tool";
import { codeOfFailure } from "./failures";
import { type FileParts, readFiles, withFiles } from "./files";
import { convexPersistence } from "./persistence";
import { saveStream } from "./stream";

const DEFAULT_MAX_TURNS = 6;

type ClaimedRun = {
	chatId: Id<"chats">;
	model: ModelChoice;
	contextWindow?: number;
	provider?: AiProviderType;
	canUseTools: boolean;
	readable: AttachmentType[];
	canSearch: boolean;
	approvedCalls: string[];
	needsTitle: boolean;
	members: string[];
};

/**
 * Reads text or attached files from a purpose-scoped chat into a structured object
 * matching `outputSchema`, streaming pieces as they arrive so callers can render live
 * progress and recover partial output if stopped or interrupted.
 */
export async function extractIntoSchema<TSchema extends z.ZodType>(
	ctx: WorkspaceActionCtx,
	{
		runId,
		outputSchema,
		systemPrompts,
		tools = [],
		maxTurns = DEFAULT_MAX_TURNS,
	}: {
		runId: Id<"chatRuns">;
		outputSchema: TSchema;
		systemPrompts: string[];
		/** Read-only tools the model may use while extracting. */
		tools?: ConvexTool[];
		maxTurns?: number;
	},
): Promise<void> {
	const { workspace } = ctx;
	const ids = { workspaceId: workspace._id, runId };
	const run: ClaimedRun | null = await ctx.runMutation(
		internal.chatRuns.claim,
		ids,
	);
	if (!run) return;

	const settle = (error?: ErrorCode) =>
		ctx.runMutation(internal.chatRuns.settle, { ...ids, error });
	try {
		const adapter = await adapterFor(ctx, run.model);
		const abortController = new AbortController();
		const countChange = changeCounter();
		let number = 0;
		const fileParts: FileParts = new Map();
		const activeTools = run.canUseTools
			? tools.map((tool) => serverTool(ctx, runId, countChange, tool))
			: [];
		const stream = chat({
			adapter,
			messages: [],
			threadId: run.chatId,
			runId,
			abortController,
			outputSchema,
			stream: true,
			agentLoopStrategy: maxIterations(maxTurns),
			tools: activeTools,
			systemPrompts,
			middleware: [
				withPersistence(
					convexPersistence(ctx, {
						chatId: run.chatId,
						runId,
						onFiles: async (files) => {
							const read = await readFiles(ctx, files, run.readable);
							for (const [id, parts] of read) fileParts.set(id, parts);
						},
					}),
				),
				withFiles(fileParts),
				answerOnLastTurn(maxTurns),
			],
		});
		const failure = await saveStream(
			stream as AsyncIterable<StreamChunk>,
			abortController,
			(chunks) => {
				number += 1;
				return ctx.runMutation(internal.chatRuns.savePiece, {
					...ids,
					number,
					chunks: JSON.stringify(chunks),
				});
			},
		);
		await settle(failure);
	} catch (error) {
		await settle(codeOfFailure(error));
		throw error;
	}
}
