import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { emptyRecipe } from "#/components/recipes/empty-recipe";
import { RecipeForm } from "#/components/recipes/recipe-form";
import { useRecipeDraft } from "#/components/recipes/use-recipe-draft";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { newRecipeLink, recipeLink } from "#/lib/links";
import { recipeFormSchema } from "#/lib/schemas/recipe-form";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";

const searchSchema = z.object({
	import: z.string().optional(),
});

export const Route = createFileRoute("/_authed/$workspace/recipes/create")({
	validateSearch: searchSchema,
	loader: () => ({ crumb: m.recipe_add() }),
	component: CreateRecipe,
});

function CreateRecipe() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const { import: importParam } = Route.useSearch();
	const importId = importParam as Id<"chats"> | undefined;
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
				...(importId && { importId }),
			});
			draft.markSaved();
			await navigate({ ...recipeLink(workspace, { _id }), replace: true });
		}),
	});

	return (
		<RecipeForm
			form={form}
			recipeId={undefined}
			importId={importId}
			onImportIdChange={(id) =>
				void navigate({ ...newRecipeLink(workspace, id), replace: true })
			}
			title={m.recipe_add()}
			draft={draft}
		/>
	);
}
