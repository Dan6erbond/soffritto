import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { changedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { RecipeForm } from "#/components/recipes/recipe-form";
import { useRecipeDraft } from "#/components/recipes/use-recipe-draft";
import { useRecipe } from "#/hooks/use-recipe";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { recipeLink } from "#/lib/links";
import { recipeFormSchema, recipeInputOf } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/recipes/$id/edit")({
	loader: () => ({ crumb: m.edit() }),
	component: EditRecipe,
});

function EditRecipe() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const recipe = useRecipe(Route.useParams().id);
	const { _id: recipeId } = recipe;
	const update = useSave(api.recipes.update, {
		saving: m.saving,
		saved: m.saved,
	});
	const draft = useRecipeDraft(recipeId);
	// What it was when the form opened, so that nobody else's change moves the text
	// someone is writing.
	const [defaultValues] = useState(() => recipeInputOf(recipe));
	const form = useAppForm({
		...draft.options,
		defaultValues,
		validators: { onChange: recipeFormSchema },
		onSubmit: changedSubmit(recipeFormSchema, async (changes) => {
			await update.mutateAsync({
				workspaceId: workspace._id,
				recipeId,
				...changes,
			});
			draft.markSaved();
			await navigate({ ...recipeLink(workspace, recipe), replace: true });
		}),
	});

	return (
		<RecipeForm
			form={form}
			recipeId={recipeId}
			importId={undefined}
			onImportIdChange={undefined}
			title={m.edit()}
			draft={draft}
		/>
	);
}
