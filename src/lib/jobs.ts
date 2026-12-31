import type { ListedJob } from "./schemas/job";

export type JobState = "running" | "finished" | "failed";

export function jobState({
	finishedAt,
	failedAt,
}: Pick<ListedJob, "finishedAt" | "failedAt">): JobState {
	if (finishedAt) return "finished";
	return failedAt ? "failed" : "running";
}

/** Running jobs, and failed ones until someone has hidden them. */
export const needsAttention = (
	job: Pick<ListedJob, "finishedAt" | "failedAt" | "dismissedAt">,
) => {
	const state = jobState(job);
	return state === "running" || (state === "failed" && !job.dismissedAt);
};
