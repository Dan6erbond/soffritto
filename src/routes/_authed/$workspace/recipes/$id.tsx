import { createFileRoute, notFound } from "@tanstack/react-router";
import { recipeQuery } from "#/hooks/use-recipe";
import { pickLanguage } from "#/lib/schemas/common/localized";
import { getLocale } from "#/paraglide/runtime";

export const Route = createFileRoute("/_authed/$workspace/recipes/$id")({
	loader: async ({ context: { queryClient, workspace }, params }) => {
		const recipe = await queryClient.ensureQueryData(
			recipeQuery(workspace, params.id),
		);
		if (!recipe) throw notFound();
		return { crumb: pickLanguage(recipe.title, getLocale())?.value ?? "" };
	},
});
