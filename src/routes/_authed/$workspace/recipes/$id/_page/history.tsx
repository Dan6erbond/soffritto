import { createFileRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import { HistorySheet } from "#/components/history/history-sheet";
import { VersionList } from "#/components/history/version-list";
import { recipeChanges } from "#/components/recipes/recipe-changes";
import { usePaginatedList } from "#/hooks/use-paginated-list";
import { useRecipe } from "#/hooks/use-recipe";
import { firstVersionsQuery } from "#/hooks/use-recipe-history";
import { useWorkspace } from "#/hooks/use-workspace";
import {
	behindDrawer,
	recipeHistoryLink,
	recipeLink,
	recipeVersionLink,
} from "#/lib/links";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute(
	"/_authed/$workspace/recipes/$id/_page/history",
)({
	loader: async ({ context: { queryClient, workspace }, params }) => ({
		crumb: m.history(),
		firstPage: await queryClient.ensureQueryData(
			firstVersionsQuery(workspace, params.id),
		),
	}),
	shouldReload: false,
	component: RecipeHistory,
});

function RecipeHistory() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const { firstPage } = Route.useLoaderData();
	const recipe = useRecipe(Route.useParams().id);
	const list = usePaginatedList(api.recipes.listVersions, {
		args: { workspaceId: workspace._id, recipeId: recipe._id },
		scope: recipe._id,
		firstPage,
	});
	const isListOnly = useMatchRoute()(recipeHistoryLink(workspace, recipe));

	return (
		<HistorySheet
			isVersionOpen={!isListOnly}
			leave={() =>
				navigate({ ...recipeLink(workspace, recipe), ...behindDrawer })
			}
			list={
				<VersionList
					list={list}
					fields={recipeChanges}
					linkTo={(version) => ({
						...recipeVersionLink(workspace, recipe, version),
						...behindDrawer,
					})}
				/>
			}
		>
			<Outlet />
		</HistorySheet>
	);
}
