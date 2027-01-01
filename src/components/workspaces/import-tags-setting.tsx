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
import { importTagsLabels } from "#/lib/import-tags-labels";
import { can } from "#/lib/permissions";
import { importTagsSchema } from "#/lib/schemas/tag";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

/** Whether importing a recipe may bring new tags into this workspace. */
export function ImportTagsSetting() {
	const workspace = useWorkspace();
	const { _id: workspaceId, slug, importTags, role } = workspace;
	const save = useSave(api.workspaces.updateImportTags, {
		saved: m.saved,
		optimistic: (queries, { importTags }) =>
			queries.setQuery(
				api.workspaces.getBySlug,
				{ slug },
				{ ...workspace, importTags },
			),
	});
	if (!can(role, "workspace.importTags")) return null;

	return (
		<Card>
			<CardHeader>
				<CardTitle>{m.import_tags()}</CardTitle>
				<CardDescription>{m.import_tags_hint()}</CardDescription>
			</CardHeader>
			<CardContent>
				<ChoiceToggle
					label={m.import_tags()}
					choices={importTagsSchema.options}
					value={importTags}
					onValueChange={(choice) =>
						save.mutate({ workspaceId, importTags: choice })
					}
				>
					{(choice) => importTagsLabels[choice]()}
				</ChoiceToggle>
			</CardContent>
		</Card>
	);
}
