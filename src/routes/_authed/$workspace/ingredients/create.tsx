import { createFileRoute } from "@tanstack/react-router";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import {
	emptyIngredient,
	IngredientForm,
} from "#/components/ingredients/ingredient-form";
import { RouteDrawer } from "#/components/route-drawer";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, ingredientLink, ingredientsLink } from "#/lib/links";
import { ingredientFormSchema } from "#/lib/schemas/ingredient";
import { m } from "#/paraglide/messages";
import { api } from "../../../../../convex/_generated/api";

export const Route = createFileRoute("/_authed/$workspace/ingredients/create")({
	loader: () => ({ crumb: m.ingredient_add() }),
	component: CreateIngredient,
});

function CreateIngredient() {
	const workspace = useWorkspace();
	const navigate = Route.useNavigate();
	const create = useSave(api.ingredients.create, { saved: m.ingredient_added });
	const form = useAppForm({
		defaultValues: emptyIngredient,
		validators: { onChange: ingredientFormSchema },
		onSubmit: parsedSubmit(ingredientFormSchema, async (values) => {
			const _id = await create.mutateAsync({
				workspaceId: workspace._id,
				...values,
			});
			await navigate({
				...ingredientLink(workspace, { _id }),
				...behindDrawer,
				replace: true,
			});
		}),
	});

	return (
		<RouteDrawer
			title={m.ingredient_add()}
			leave={() =>
				navigate({
					...ingredientsLink(workspace),
					...behindDrawer,
					replace: true,
				})
			}
		>
			<IngredientForm form={form} editing={undefined} />
		</RouteDrawer>
	);
}
