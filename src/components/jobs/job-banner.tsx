import { useJobs } from "#/hooks/use-jobs";
import { useWorkspace } from "#/hooks/use-workspace";
import { needsAttention } from "#/lib/jobs";
import type { JobKind } from "#/lib/schemas/job";
import { JobStatus } from "./job-status";

/** Shows a job of the workspace on the page that it changes, while it matters. */
export function JobBanner({ kind }: { kind: JobKind }) {
	const scope = { workspaceId: useWorkspace()._id };
	const job = useJobs(scope).find(
		(item) => item.type === "job" && item.kind === kind,
	);
	return job && needsAttention(job) ? (
		<JobStatus job={job} scope={scope} />
	) : null;
}
