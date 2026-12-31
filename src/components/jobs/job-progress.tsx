import { Progress } from "#/components/ui/progress";
import { formatNumber } from "#/lib/format-number";
import type { ListedJob } from "#/lib/schemas/job";
import { m } from "#/paraglide/messages";

/** How far a running job is. Without a total, the bar only says that it's running. */
export function JobProgress({
	job: { done, total },
	label,
}: {
	job: Pick<ListedJob, "done" | "total">;
	label: string;
}) {
	return (
		<div className="flex w-full flex-col gap-1">
			<Progress
				aria-label={label}
				value={total ? done : null}
				max={total || 1}
				className={total ? undefined : "animate-pulse"}
			/>
			{!!total && (
				<span className="text-xs text-muted-foreground tabular-nums">
					{m.job_progress({
						done: formatNumber(done),
						total: formatNumber(total),
					})}
				</span>
			)}
		</div>
	);
}
