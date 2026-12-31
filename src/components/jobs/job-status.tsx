import { X } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { type JobScope, useJobActions } from "#/hooks/use-jobs";
import { jobIcons, jobLabels } from "#/lib/job-labels";
import { jobState } from "#/lib/jobs";
import type { ListedJob } from "#/lib/schemas/job";
import { m } from "#/paraglide/messages";
import { JobProgress } from "./job-progress";

/** One job: what it does, how far it is, and what to do if it has failed. */
export function JobStatus({
	job,
	scope,
	...props
}: {
	job: ListedJob;
	scope: JobScope;
	role?: "listitem";
}) {
	const { retry, dismiss, isPending } = useJobActions(scope);
	const state = jobState(job);
	const label = jobLabels[job.kind][state]();

	return (
		<Item variant="outline" size="sm" {...props}>
			<ItemMedia variant="icon">
				<MappedIcon icons={jobIcons} value={job.kind} />
			</ItemMedia>
			<ItemContent>
				<ItemTitle className={state === "failed" ? "text-destructive" : ""}>
					{label}
				</ItemTitle>
				{state === "running" && <JobProgress job={job} label={label} />}
			</ItemContent>
			{state === "failed" && (
				<ItemActions>
					<Button
						variant="outline"
						size="sm"
						disabled={isPending}
						onClick={() => retry(job)}
					>
						{m.job_retry()}
					</Button>
					<IconTooltip label={m.job_dismiss()}>
						<Button
							variant="ghost"
							size="icon-sm"
							disabled={isPending}
							onClick={() => dismiss(job)}
						>
							<X />
						</Button>
					</IconTooltip>
				</ItemActions>
			)}
		</Item>
	);
}
