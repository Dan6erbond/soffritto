import { MappedIcon } from "#/components/choices/mapped-icon";
import { ExternalLink } from "#/components/external-link";
import { JobProgress } from "#/components/jobs/job-progress";
import { Button } from "#/components/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemFooter,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "#/components/ui/item";
import { Spinner } from "#/components/ui/spinner";
import { useFoodSources } from "#/hooks/use-food-sources";
import { useFormatDate } from "#/hooks/use-format-date";
import { useSave } from "#/hooks/use-save";
import { foodSourceIcons, foodSources } from "#/lib/food-sources";
import { jobLabels } from "#/lib/job-labels";
import { jobState } from "#/lib/jobs";
import type { FoodSourceStatus } from "#/lib/schemas/food-source-status";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { SourceLicences } from "./source-licences";

/** The databases that foods come from, each with its import. */
export function FoodSourceList() {
	return (
		<ItemGroup aria-label={m.food_sources()}>
			{useFoodSources().map((status) => (
				<SourceItem key={status.source} status={status} />
			))}
		</ItemGroup>
	);
}

function SourceItem({ status }: { status: FoodSourceStatus }) {
	const { source, latest, latestFinished } = status;
	const { name, link } = foodSources[source];
	const isRunning = latest !== null && jobState(latest) === "running";
	const start = useSave(api.foodImports.start, {
		saved: m.food_import_started,
	});

	return (
		<Item role="listitem" variant="outline">
			<ItemMedia variant="icon">
				<MappedIcon icons={foodSourceIcons} value={source} />
			</ItemMedia>
			<ItemContent>
				<ItemTitle>
					<ExternalLink href={link}>{name}</ExternalLink>
				</ItemTitle>
				<ItemDescription>
					<ImportStatus status={status} />
				</ItemDescription>
			</ItemContent>
			<ItemActions>
				<Button
					variant={latestFinished ? "outline" : "default"}
					disabled={isRunning || start.isPending}
					onClick={() => start.mutate({ source })}
				>
					{isRunning && <Spinner />}
					{latestFinished ? m.food_import_update() : m.food_import()}
				</Button>
			</ItemActions>
			<ItemFooter>
				<SourceLicences source={source} />
			</ItemFooter>
		</Item>
	);
}

/** Announced to screen readers when it changes. */
function ImportStatus({ status }: { status: FoodSourceStatus }) {
	const formatDate = useFormatDate();
	const { latest, latestFinished } = status;
	if (!latest) return <output>{m.food_import_none()}</output>;

	const state = jobState(latest);
	return (
		<output className="flex flex-col">
			{state === "running" && (
				<JobProgress job={latest} label={jobLabels.importFoods.running()} />
			)}
			{state === "failed" && (
				<span className="text-destructive">{m.food_import_failed()}</span>
			)}
			{state === "finished" &&
				m.food_import_result({
					total: latest.done,
					added: latest.changes?.added ?? 0,
					updated: latest.changes?.updated ?? 0,
				})}
			{state !== "finished" && latestFinished && (
				<span>{m.food_count({ count: latestFinished.done })}</span>
			)}
			{latestFinished?.finishedAt && (
				<span>
					{m.food_import_last({ date: formatDate(latestFinished.finishedAt) })}
				</span>
			)}
		</output>
	);
}
