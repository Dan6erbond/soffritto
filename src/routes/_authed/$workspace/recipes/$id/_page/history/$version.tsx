import { createFileRoute, notFound } from "@tanstack/react-router";
import { VersionView } from "#/components/history/version-view";
import { recipeChanges } from "#/components/recipes/recipe-changes";
import { RecipeView } from "#/components/recipes/recipe-view";
import { useRecipe } from "#/hooks/use-recipe";
import {
	recipeVersionQuery,
	useRecipeVersion,
} from "#/hooks/use-recipe-history";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, recipeHistoryLink, recipeLink } from "#/lib/links";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute(
	"/_authed/$workspace/recipes/$id/_page/history/$version",
)({
	params: { parse: ({ version }) => ({ version: Number(version) }) },
	loader: async ({ context: { queryClient, workspace }, params }) => {
		const { id, version } = params;
		if (!Number.isInteger(version)) throw notFound();
		const found = await queryClient.ensureQueryData(
			recipeVersionQuery(workspace, id, version),
		);
		if (!found) throw notFound();
		return { crumb: m.version() };
	},
	component: RecipeVersion,
});

function RecipeVersion() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const { id, version: versionId } = Route.useParams();
	const recipe = useRecipe(id);
	const version = useRecipeVersion(id, versionId);
	const restore = useSave(api.recipes.restoreVersion, {
		saved: m.version_restore_done,
	});

	return (
		<VersionView
			version={version}
			fields={recipeChanges}
			back={{ ...recipeHistoryLink(workspace, recipe), ...behindDrawer }}
			isRestoring={restore.isPending}
			restore={() =>
				restore.mutate(
					{
						workspaceId: workspace._id,
						recipeId: recipe._id,
						version: versionId,
					},
					{
						onSuccess: () =>
							navigate({ ...recipeLink(workspace, recipe), ...behindDrawer }),
					},
				)
			}
		>
			<RecipeView recipe={version.after} />
		</VersionView>
	);
}
