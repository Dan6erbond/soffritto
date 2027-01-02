import { CircleAlert, ScanText } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { ItemGroup } from "#/components/ui/item";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "#/components/ui/popover";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "#/components/ui/sheet";
import { Spinner } from "#/components/ui/spinner";
import { type JobScope, useJobs } from "#/hooks/use-jobs";
import { useIsMobile } from "#/hooks/use-mobile";
import { jobLabels } from "#/lib/job-labels";
import { jobState, needsAttention } from "#/lib/jobs";
import type { ListedActivity } from "#/lib/schemas/job";
import { m } from "#/paraglide/messages";
import { JobStatus } from "./job-status";

/** Says how a job or recipe import ended that was still running a moment ago. */
function useEndToasts(jobs: ListedActivity[]) {
	const running = useRef(new Set<string>());
	useEffect(() => {
		for (const job of jobs) {
			const state = jobState(job);
			if (state === "running") running.current.add(job._id);
			else if (running.current.delete(job._id)) {
				const show = state === "failed" ? toast.error : toast.success;
				const text =
					job.type === "import"
						? state === "failed"
							? m.job_import_recipe_failed()
							: m.job_import_recipe_finished()
						: jobLabels[job.kind][state]();
				show(text);
			}
		}
	}, [jobs]);
}

/** In the header while a job is running or failed, or an import is waiting to be saved. */
export function JobsButton(scope: JobScope) {
	const all = useJobs(scope);
	const isMobile = useIsMobile();
	useEndToasts(all);
	const jobs = all.filter(needsAttention);
	if (jobs.length === 0) return null;

	const isRunning = jobs.some((job) => jobState(job) === "running");
	const hasFailed = jobs.some((job) => jobState(job) === "failed");
	const label = isRunning
		? m.jobs_running()
		: hasFailed
			? m.jobs_failed()
			: m.jobs_ready();
	const button = (
		<Button variant="ghost" size="icon">
			{isRunning ? (
				<Spinner />
			) : hasFailed ? (
				<CircleAlert className="text-destructive" />
			) : (
				<ScanText />
			)}
		</Button>
	);
	const list = (
		<ItemGroup aria-label={m.jobs_title()}>
			{jobs.map((job) => (
				<JobStatus key={job._id} role="listitem" job={job} scope={scope} />
			))}
		</ItemGroup>
	);

	return isMobile ? (
		<Sheet>
			<IconTooltip label={label}>
				<SheetTrigger render={button} />
			</IconTooltip>
			<SheetContent side="top">
				<SheetHeader>
					<SheetTitle>{m.jobs_title()}</SheetTitle>
				</SheetHeader>
				<div className="px-4 pb-4">{list}</div>
			</SheetContent>
		</Sheet>
	) : (
		<Popover>
			<IconTooltip label={label}>
				<PopoverTrigger render={button} />
			</IconTooltip>
			<PopoverContent align="end" className="w-96">
				<PopoverTitle>{m.jobs_title()}</PopoverTitle>
				{list}
			</PopoverContent>
		</Popover>
	);
}
