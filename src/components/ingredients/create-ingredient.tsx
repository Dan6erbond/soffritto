import { useState } from "react";
import type { CreateEntityProps } from "#/components/entities/create-entity";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { RouteDrawer } from "#/components/route-drawer";
import { useSave } from "#/hooks/use-save";
import { useWorkspace } from "#/hooks/use-workspace";
import type { SuggestedFood } from "#/lib/schemas/food-data";
import {
	ingredientFormSchema,
	type ShownIngredient,
} from "#/lib/schemas/ingredient";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { api } from "#convex/api";
import { emptyIngredient, IngredientForm } from "./ingredient-form";

/** The drawer for a new ingredient, on its own page and in a field that picks one. */
export default function CreateIngredient({
	name,
	onCreated,
	leave,
}: Partial<Pick<CreateEntityProps, "name">> &
	Pick<CreateEntityProps, "leave"> & {
		onCreated: (id: ShownIngredient["_id"]) => unknown;
	}) {
	const { _id: workspaceId } = useWorkspace();
	const create = useSave(api.ingredients.create, { saved: m.ingredient_added });
	const [food, setFood] = useState<SuggestedFood>();
	const form = useAppForm({
		defaultValues: name
			? { ...emptyIngredient, name: { [getLocale()]: name } }
			: emptyIngredient,
		validators: { onChange: ingredientFormSchema },
		onSubmit: parsedSubmit(ingredientFormSchema, async (values) => {
			const id = await create.mutateAsync({
				workspaceId,
				// The form doesn't show these two.
				gramsPerMl: food?.gramsPerMl,
				measures: food?.measures,
				...values,
				foodId: food?._id,
			});
			await onCreated(id);
		}),
	});

	return (
		<RouteDrawer title={m.ingredient_add()} leave={leave}>
			<IngredientForm
				form={form}
				editing={undefined}
				foodLink={{ food, onChange: setFood }}
			/>
		</RouteDrawer>
	);
}
