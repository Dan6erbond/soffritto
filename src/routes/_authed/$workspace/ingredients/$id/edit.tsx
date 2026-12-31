import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { changedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { IngredientForm } from "#/components/ingredients/ingredient-form";
import { useIngredient } from "#/hooks/use-ingredient";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, ingredientLink } from "#/lib/links";
import { ingredientFormSchema } from "#/lib/schemas/ingredient";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute(
	"/_authed/$workspace/ingredients/$id/edit",
)({
	loader: () => ({ crumb: m.edit() }),
	component: EditIngredient,
});

function EditIngredient() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const ingredient = useIngredient(Route.useParams().id);
	const { _id: ingredientId } = ingredient;
	const update = useSave(api.ingredients.update, { saved: m.saved });
	// What it was when the form opened, so that nobody else's change moves the text
	// someone is writing.
	const [defaultValues] = useState(
		(): z.input<typeof ingredientFormSchema> => ({
			...z.encode(ingredientFormSchema, ingredient),
			photo: ingredient.photoUrl ? { url: ingredient.photoUrl } : undefined,
		}),
	);
	const form = useAppForm({
		defaultValues,
		validators: { onChange: ingredientFormSchema },
		onSubmit: changedSubmit(ingredientFormSchema, async (changes) => {
			await update.mutateAsync({
				workspaceId: workspace._id,
				ingredientId,
				...changes,
			});
			await navigate({
				...ingredientLink(workspace, ingredient),
				...behindDrawer,
				replace: true,
			});
		}),
	});

	return (
		<IngredientForm form={form} editing={ingredientId} foodLink={undefined} />
	);
}
