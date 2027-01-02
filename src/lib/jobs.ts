import type { ListedActivity } from "./schemas/job";

export type JobState = "running" | "finished" | "failed";

export function jobState({
	finishedAt,
	failedAt,
}: Pick<ListedActivity, "finishedAt" | "failedAt">): JobState {
	if (finishedAt) return "finished";
	return failedAt ? "failed" : "running";
}

/**
 * Running jobs, failed jobs until hidden, and recipe imports until their recipe is saved.
 */
export const needsAttention = (activity: ListedActivity) => {
	if (activity.type === "import") return activity.recipeId === undefined;
	const state = jobState(activity);
	return state === "running" || (state === "failed" && !activity.dismissedAt);
};
