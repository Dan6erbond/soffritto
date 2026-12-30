import { MappedIcon } from "#/components/choices/mapped-icon";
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
import { foodImportState } from "#/lib/food-imports";
import { foodSourceIcons, foodSources } from "#/lib/food-sources";
import type { FoodSourceStatus } from "#/lib/schemas/food-data";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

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
	const { name, link, licences } = foodSources[source];
	const isRunning = latest !== null && foodImportState(latest) === "running";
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
			<ItemFooter className="flex-wrap justify-start gap-x-3 text-xs text-muted-foreground">
				{licences.map((licence) => (
					<span key={licence.covers}>
						{licenceLabels[licence.covers]()}{" "}
						<ExternalLink href={licence.link}>{licence.name}</ExternalLink>
					</span>
				))}
			</ItemFooter>
		</Item>
	);
}

const licenceLabels = {
	database: m.licence_database,
	contents: m.licence_contents,
};

function ExternalLink({ href, children }: { href: string; children: string }) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noreferrer"
			className="underline underline-offset-4"
		>
			{children}
		</a>
	);
}

/** Announced to screen readers when it changes. */
function ImportStatus({ status }: { status: FoodSourceStatus }) {
	const formatDate = useFormatDate();
	const { latest, latestFinished } = status;
	if (!latest) return <output>{m.food_import_none()}</output>;

	const state = foodImportState(latest);
	return (
		<output className="flex flex-col">
			{state === "running" && m.food_import_running({ count: latest.total })}
			{state === "failed" && (
				<span className="text-destructive">{m.food_import_failed()}</span>
			)}
			{state === "finished" && m.food_import_result(latest)}
			{state !== "finished" && latestFinished && (
				<span>{m.food_count({ count: latestFinished.total })}</span>
			)}
			{latestFinished?.finishedAt && (
				<span>
					{m.food_import_last({ date: formatDate(latestFinished.finishedAt) })}
				</span>
			)}
		</output>
	);
}
