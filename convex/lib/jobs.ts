import { cleanup, start, type WorkflowId } from "@convex-dev/workflow";
import { mergedStream, stream } from "convex-helpers/server/stream";
import { jobState } from "#/lib/jobs";
import type { JobKind, ListedActivity } from "#/lib/schemas/job";
import { components, internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import schema from "../schema";
import { lastRunOf } from "./chat_runs";
import type {
	AuthedMutationCtx,
	AuthedQueryCtx,
	Reader,
	Writer,
} from "./context";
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

const jobRow = ({
	_id,
	kind,
	source,
	done,
	total,
	changes,
	finishedAt,
	failedAt,
	dismissedAt,
}: Doc<"jobs">): ListedActivity => ({
	type: "job",
	_id,
	kind,
	source,
	done,
	total,
	changes,
	finishedAt,
	failedAt,
	dismissedAt,
});

const importRow = (
	chat: Doc<"chats">,
	run: Doc<"chatRuns"> | undefined,
): ListedActivity => ({
	type: "import",
	_id: chat._id,
	title: chat.title,
	finishedAt:
		run?.finishedAt !== undefined && !run.error ? run.finishedAt : undefined,
	failedAt: run?.error ? run.finishedAt : undefined,
	recipeId: chat.recipeId,
});

/** The latest job of each kind and each recipe import of this person, newest first. */
export async function listJobs(
	ctx: AuthedQueryCtx,
	workspaceId?: Id<"workspaces">,
): Promise<ListedActivity[]> {
	const jobsStream = stream(ctx.db, schema)
		.query("jobs")
		.withIndex("by_workspaceId", (q) => q.eq("workspaceId", workspaceId))
		.order("desc")
		.map(async (job) => jobRow(job));

	const combined = workspaceId
		? mergedStream(
				[
					jobsStream,
					stream(ctx.db, schema)
						.query("chats")
						.withIndex("by_workspaceId_and_purpose_and_createdBy", (q) =>
							q
								.eq("workspaceId", workspaceId)
								.eq("purpose", "recipeImport")
								.eq("createdBy", ctx.user.id),
						)
						.order("desc")
						.map(async (chat) => importRow(chat, await lastRunOf(ctx, chat))),
				],
				["_creationTime"],
			)
		: jobsStream;

	const recent = await combined.take(MAX_RECENT);
	const seenKinds = new Set<string>();
	return recent.filter((item) => {
		if (item.type !== "job") return true;
		const key = `${item.kind} ${item.source}`;
		if (seenKinds.has(key)) return false;
		seenKinds.add(key);
		return true;
	});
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
