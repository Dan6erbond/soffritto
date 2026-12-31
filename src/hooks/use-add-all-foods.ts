import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

/** Adds all foods to the open workspace. `count` is how many of them are new. */
export function useAddAllFoods() {
	const { _id: workspaceId } = useWorkspace();
	// Counting reads all foods, so use this only where someone sees the number.
	const { data: count } = useQuery(
		convexQuery(api.ingredients.countNewFoods, { workspaceId }),
	);
	const { mutateAsync, isPending } = useSave(api.ingredients.addAllFoods, {
		saved: m.foods_add_all_started,
	});
	return { count, isPending, addAll: () => mutateAsync({ workspaceId }) };
}
