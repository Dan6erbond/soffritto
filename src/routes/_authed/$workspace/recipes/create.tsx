import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { emptyRecipe } from "#/components/recipes/empty-recipe";
import { RecipeForm } from "#/components/recipes/recipe-form";
import { useRecipeDraft } from "#/components/recipes/use-recipe-draft";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { recipeLink } from "#/lib/links";
import { recipeFormSchema } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/recipes/create")({
	loader: () => ({ crumb: m.recipe_add() }),
	component: CreateRecipe,
});

function CreateRecipe() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const create = useSave(api.recipes.create, {
		saving: m.saving,
		saved: m.recipe_added,
	});
	const draft = useRecipeDraft("new");
	const [defaultValues] = useState(emptyRecipe);
	const form = useAppForm({
		...draft.options,
		defaultValues,
		validators: { onChange: recipeFormSchema },
		onSubmit: parsedSubmit(recipeFormSchema, async (values) => {
			const _id = await create.mutateAsync({
				workspaceId: workspace._id,
				...values,
			});
			draft.markSaved();
			await navigate({ ...recipeLink(workspace, { _id }), replace: true });
		}),
	});

	return (
		<RecipeForm
			form={form}
			recipeId={undefined}
			title={m.recipe_add()}
			draft={draft}
		/>
	);
}
