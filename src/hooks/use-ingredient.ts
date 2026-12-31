import { convexQuery } from "@convex-dev/react-query";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

export const ingredientQuery = (
	{ _id }: Pick<MemberWorkspace, "_id">,
	id: string,
) => convexQuery(api.ingredients.get, { workspaceId: _id, id });

/** An ingredient of the open workspace, live. The route has loaded it already. */
export function useIngredient(id: string) {
	const { data } = useSuspenseQuery(ingredientQuery(useWorkspace(), id));
	if (!data) throw notFound();
	return data;
}

/** What the badge of an ingredient and its preview show, live. Null if it's gone. */
export function useIngredientPreview(id: string | undefined) {
	const { _id: workspaceId } = useWorkspace();
	const { data } = useQuery(
		convexQuery(api.ingredients.preview, id ? { workspaceId, id } : "skip"),
	);
	return data;
}
