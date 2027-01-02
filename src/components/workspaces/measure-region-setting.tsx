import { ChoiceToggle } from "#/components/choices/choice-toggle";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { formatNumber } from "#/lib/format-number";
import { measureRegionSchema } from "#/lib/schemas/common/amount";
import { measureRegionLabels } from "#/lib/unit-labels";
import { regionalSizes } from "#/lib/units";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

const inMl = (value: number) =>
	formatNumber(value, { maximumFractionDigits: 1 });

/** How large a cup and a spoon are in this workspace. */
export function MeasureRegionSetting() {
	const workspace = useWorkspace();
	const { _id: workspaceId, slug, measureRegion } = workspace;
	const save = useSave(api.workspaces.updateMeasureRegion, {
		saved: m.saved,
		optimistic: (queries, { measureRegion }) =>
			queries.setQuery(
				api.workspaces.getBySlug,
				{ slug },
				{ ...workspace, measureRegion },
			),
	});
	const { cup, tbsp, tsp } = regionalSizes[measureRegion];

	return (
		<Card>
			<CardHeader>
				<CardTitle>{m.measure_region()}</CardTitle>
				<CardDescription>
					{m.measure_region_sizes({
						cup: inMl(cup),
						tbsp: inMl(tbsp),
						tsp: inMl(tsp),
					})}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<ChoiceToggle
					label={m.measure_region()}
					choices={measureRegionSchema.options}
					value={measureRegion}
					onValueChange={(region) =>
						save.mutate({ workspaceId, measureRegion: region })
					}
				>
					{(region) => measureRegionLabels[region]()}
				</ChoiceToggle>
			</CardContent>
		</Card>
	);
}
