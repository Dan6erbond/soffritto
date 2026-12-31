import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "../../convex/_generated/api";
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
