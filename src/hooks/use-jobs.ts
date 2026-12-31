import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import type { ListedJob } from "#/lib/schemas/job";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { useSave } from "./use-save";

export type JobScope = { workspaceId?: MemberWorkspace["_id"] };

/** The latest job of each kind, live. Without a workspace, those of the instance. */
export function useJobs({ workspaceId }: JobScope) {
	const { data = [] } = useQuery(convexQuery(api.jobs.list, { workspaceId }));
	return data;
}

export function useJobActions({ workspaceId }: JobScope) {
	const retry = useSave(api.jobs.retry, { saved: m.job_retried });
	const dismiss = useSave(api.jobs.dismiss, { saved: m.job_dismissed });
	return {
		isPending: retry.isPending || dismiss.isPending,
		retry: ({ _id }: ListedJob) => retry.mutate({ workspaceId, jobId: _id }),
		dismiss: ({ _id }: ListedJob) =>
			dismiss.mutate({ workspaceId, jobId: _id }),
	};
}
