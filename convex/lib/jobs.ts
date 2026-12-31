import { cleanup, start, type WorkflowId } from "@convex-dev/workflow";
import { uniqBy } from "es-toolkit";
import { jobState } from "#/lib/jobs";
import type { JobKind } from "#/lib/schemas/job";
import { components, internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { AuthedMutationCtx, Reader, Writer } from "./context";
import { fail } from "./errors";

/** How many of the last jobs to look through for the ones that people see. */
const MAX_RECENT = 20;

/** What tells the jobs apart of which only one runs at a time. */
type JobTarget = Pick<Doc<"jobs">, "kind" | "workspaceId" | "source">;

/** The workflow behind each kind of job. */
const workflowOf = (kind: JobKind) =>
	({
		addFoods: internal.ingredients.addFoodsWorkflow,
		importFoods: internal.foodImports.importWorkflow,
	})[kind];

export function latestJob(
	ctx: Reader,
	{ kind, workspaceId, source }: JobTarget,
) {
	return ctx.db
		.query("jobs")
		.withIndex("by_workspaceId_and_kind_and_source", (q) =>
			q.eq("workspaceId", workspaceId).eq("kind", kind).eq("source", source),
		)
		.order("desc")
		.first();
}

export function latestFinishedJob(
	ctx: Reader,
	{ kind, workspaceId, source }: JobTarget,
) {
	return ctx.db
		.query("jobs")
		.withIndex("by_workspaceId_and_kind_and_source_and_finishedAt", (q) =>
			q
				.eq("workspaceId", workspaceId)
				.eq("kind", kind)
				.eq("source", source)
				.gt("finishedAt", 0),
		)
		.order("desc")
		.first();
}

/** The latest job of each kind, in a workspace or for the whole instance. */
export async function listJobs(ctx: Reader, workspaceId?: Id<"workspaces">) {
	const recent = await ctx.db
		.query("jobs")
		.withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
		.order("desc")
		.take(MAX_RECENT);
	return uniqBy(recent, ({ kind, source }) => `${kind} ${source}`);
}

export async function getJob(ctx: Reader, id: Id<"jobs">) {
	const job = await ctx.db.get("jobs", id);
	if (!job) throw new Error(`There is no job ${id}`);
	return job;
}

/** Refuses a job of another workspace, as if it didn't exist. */
export async function requireJob(
	ctx: Reader,
	workspaceId: Id<"workspaces"> | undefined,
	id: Id<"jobs">,
) {
	const job = await ctx.db.get("jobs", id);
	return job?.workspaceId === workspaceId && job ? job : fail("job_not_found");
}

/** Runs in the background, one at a time for each target. */
export async function startJob(
	ctx: AuthedMutationCtx,
	{ total, ...target }: JobTarget & Pick<Doc<"jobs">, "total">,
) {
	const latest = await latestJob(ctx, target);
	if (latest && jobState(latest) === "running") fail("job_running");
	const jobId = await ctx.db.insert("jobs", { ...target, total, done: 0 });
	await start(
		ctx,
		workflowOf(target.kind),
		{ jobId, source: target.source },
		{ onComplete: internal.jobs.end, context: { jobId } },
	);
}

/** Starts a failed job again, as a new one. */
export async function retryJob(ctx: AuthedMutationCtx, job: Doc<"jobs">) {
	if (jobState(job) !== "failed") return;
	const { kind, workspaceId, source, total } = job;
	await startJob(ctx, { kind, workspaceId, source, total });
}

export async function dismissJob(ctx: Writer, job: Doc<"jobs">) {
	if (jobState(job) !== "failed" || job.dismissedAt) return;
	await ctx.db.patch("jobs", job._id, { dismissedAt: Date.now() });
}

export async function advanceJob(
	ctx: Writer,
	{ _id, done, total, changes }: Doc<"jobs">,
	step: { done: number; total?: number; added?: number; updated?: number },
) {
	const { added = 0, updated = 0 } = step;
	await ctx.db.patch("jobs", _id, {
		done: done + step.done,
		total: step.total ?? total,
		changes: {
			added: (changes?.added ?? 0) + added,
			updated: (changes?.updated ?? 0) + updated,
		},
	});
}

export async function endJob(
	ctx: MutationCtx,
	job: Doc<"jobs">,
	workflowId: string,
	hasSucceeded: boolean,
) {
	if (jobState(job) !== "running") return;
	await ctx.db.patch("jobs", job._id, {
		[hasSucceeded ? "finishedAt" : "failedAt"]: Date.now(),
	});
	// Our record says it all, and Workflow never deletes its own.
	await cleanup(ctx, components.workflow, workflowId as WorkflowId);
}
