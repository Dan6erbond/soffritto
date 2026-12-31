import type { EntityTemplates } from "#/components/entities/entity-types";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { useSave } from "./use-save";
import { useSuggestedFoods } from "./use-suggested-foods";
import { useWorkspace } from "./use-workspace";

/** Starter foods, which become ingredients when someone picks them. */
export function useFoodTemplates(typed: string): EntityTemplates {
	const { _id: workspaceId } = useWorkspace();
	const { foods, isSearching } = useSuggestedFoods(typed);
	const { mutateAsync } = useSave(api.ingredients.addFood, {
		saved: m.ingredient_added,
	});
	return {
		title: m.foods_starter(),
		// Someone who types fast and presses Enter must not pick from the last results.
		found: isSearching ? [] : foods,
		isSearching,
		add: (id) => {
			const food = foods.find(({ _id }) => _id === id);
			if (!food) throw new Error("Not offered");
			return mutateAsync({ workspaceId, foodId: food._id });
		},
	};
}
