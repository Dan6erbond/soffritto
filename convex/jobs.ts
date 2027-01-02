import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import { listedActivitySchema } from "#/lib/schemas/job";
import { internalMutation, scopeMutation, scopeQuery } from "./lib/functions";
import {
	dismissJob,
	endJob,
	getJob,
	listJobs,
	requireJob,
	retryJob,
} from "./lib/jobs";

const jobId = idField("jobs");

export const list = scopeQuery({
	args: {},
	returns: listedActivitySchema.array(),
	handler: (ctx) => listJobs(ctx, ctx.workspaceId),
});

export const retry = scopeMutation({
	args: { jobId },
	returns: z.null(),
	handler: async (ctx, { jobId }) => {
		await retryJob(ctx, await requireJob(ctx, ctx.workspaceId, jobId));
		return null;
	},
});

export const dismiss = scopeMutation({
	args: { jobId },
	returns: z.null(),
	handler: async (ctx, { jobId }) => {
		await dismissJob(ctx, await requireJob(ctx, ctx.workspaceId, jobId));
		return null;
	},
});

/** Workflow calls this once, however a job ends. */
export const end = internalMutation({
	args: {
		workflowId: z.string(),
		context: z.object({ jobId }),
		result: z.union([
			z.object({ kind: z.literal("success"), returnValue: z.any() }),
			z.object({
				kind: z.literal("failed"),
				error: z.string(),
				errorData: z.any().optional(),
			}),
			z.object({ kind: z.literal("canceled") }),
		]),
	},
	returns: z.null(),
	handler: async (ctx, { workflowId, context, result }) => {
		if (result.kind === "failed") console.error(result.error);
		await endJob(
			ctx,
			await getJob(ctx, context.jobId),
			workflowId,
			result.kind === "success",
		);
		return null;
	},
});
