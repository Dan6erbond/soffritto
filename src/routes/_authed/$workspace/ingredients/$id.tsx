import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { RouteDrawer } from "#/components/route-drawer";
import { ingredientQuery, useIngredient } from "#/hooks/use-ingredient";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, ingredientsLink } from "#/lib/links";
import { pickLanguage } from "#/lib/schemas/common/localized";
import { getLocale } from "#/paraglide/runtime";

export const Route = createFileRoute("/_authed/$workspace/ingredients/$id")({
	loader: async ({ context: { queryClient, workspace }, params }) => {
		const ingredient = await queryClient.ensureQueryData(
			ingredientQuery(workspace, params.id),
		);
		if (!ingredient) throw notFound();
		return { crumb: pickLanguage(ingredient.name, getLocale())?.value ?? "" };
	},
	component: IngredientDrawer,
});

/** Stays open while its content changes between looking and editing. */
function IngredientDrawer() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const name = useLocalized()(useIngredient(Route.useParams().id).name);

	return (
		<RouteDrawer
			title={name?.value ?? ""}
			lang={name?.language}
			leave={() =>
				navigate({
					...ingredientsLink(workspace),
					...behindDrawer,
					replace: true,
				})
			}
		>
			<Outlet />
		</RouteDrawer>
	);
}
