import { convexQuery, useConvexAction } from "@convex-dev/react-query";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useDebounceValue } from "usehooks-ts";
import { type RecipeDraft, recipeUrlInput } from "#/lib/schemas/recipe-draft";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

/** Reads the recipe on a web page. Nothing is saved, so the caller shows what fails. */
export function useReadRecipePage(
	onRead: (draft: RecipeDraft) => Promise<void>,
) {
	const { _id: workspaceId } = useWorkspace();
	const read = useConvexAction(api.recipes.readPage);
	return useMutation({
		mutationFn: async (url: string) => onRead(await read({ workspaceId, url })),
	});
}

/** The recipe that the workspace already has from the address that someone types. */
export function useRecipeFrom(typed: string) {
	const { _id: workspaceId } = useWorkspace();
	const [address] = useDebounceValue(typed, 300);
	const url = recipeUrlInput.safeParse(address).data;
	return useQuery(
		convexQuery(api.recipes.getFrom, url ? { workspaceId, url } : "skip"),
	).data;
}
