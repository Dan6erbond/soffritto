import { Link } from "@tanstack/react-router";
import { ScanText, X } from "lucide-react";
import { MappedIcon } from "#/components/choices/mapped-icon";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { type JobScope, useJobActions } from "#/hooks/use-jobs";
import { useWorkspace } from "#/hooks/use-workspace";
import { jobIcons, jobLabels } from "#/lib/job-labels";
import { type JobState, jobState } from "#/lib/jobs";
import { newRecipeLink } from "#/lib/links";
import type { ListedActivity, ListedImportJob } from "#/lib/schemas/job";
import { m } from "#/paraglide/messages";
import { JobProgress } from "./job-progress";

const importLabels: Record<JobState, () => string> = {
	running: m.job_import_recipe_running,
	finished: m.job_import_recipe_finished,
	failed: m.job_import_recipe_failed,
};

function ImportJobStatus({
	item,
	...props
}: {
	item: ListedImportJob;
	role?: "listitem";
}) {
	const workspace = useWorkspace();
	const state = jobState(item);
	return (
		<Item variant="outline" size="sm" {...props}>
			<ItemMedia variant="icon">
				<ScanText />
			</ItemMedia>
			<ItemContent>
				<ItemTitle className={state === "failed" ? "text-destructive" : ""}>
					{importLabels[state]()}
				</ItemTitle>
				<ItemDescription className="truncate">{item.title}</ItemDescription>
			</ItemContent>
			<ItemActions>
				<Button
					variant="outline"
					size="sm"
					nativeButton={false}
					render={<Link {...newRecipeLink(workspace, item._id)} />}
				>
					{m.job_import_open()}
				</Button>
			</ItemActions>
		</Item>
	);
}

/** One job or recipe import: what it does, how far it is, and what to do next. */
export function JobStatus({
	job,
	scope,
	...props
}: {
	job: ListedActivity;
	scope: JobScope;
	role?: "listitem";
}) {
	const { retry, dismiss, isPending } = useJobActions(scope);
	if (job.type === "import") return <ImportJobStatus item={job} {...props} />;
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
