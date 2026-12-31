import { convexQuery } from "@convex-dev/react-query";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDebounceValue } from "usehooks-ts";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

/** Foods that match what someone types, without those the workspace has already. */
export function useSuggestedFoods(typed: string) {
	const { _id: workspaceId } = useWorkspace();
	const text = typed.trim().slice(0, 100);
	const [searched] = useDebounceValue(text, 300);
	const { data = [], isPlaceholderData } = useQuery({
		...convexQuery(
			api.ingredients.suggestFoods,
			searched ? { workspaceId, text: searched } : "skip",
		),
		placeholderData: keepPreviousData,
	});
	return {
		foods: text ? data : [],
		isSearching: !!text && (isPlaceholderData || searched !== text),
	};
}
