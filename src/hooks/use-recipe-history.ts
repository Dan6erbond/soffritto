import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { PAGE_SIZE } from "#/lib/lists/query";
import type { MemberWorkspace } from "#/lib/schemas/workspace";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

type InWorkspace = Pick<MemberWorkspace, "_id">;

export const firstVersionsQuery = ({ _id }: InWorkspace, recipeId: string) =>
	convexQuery(api.recipes.listVersions, {
		workspaceId: _id,
		recipeId,
		paginationOpts: { numItems: PAGE_SIZE, cursor: null },
	});

export const recipeVersionQuery = (
	{ _id }: InWorkspace,
	recipeId: string,
	version: number,
) =>
	convexQuery(api.recipes.compareVersion, {
		workspaceId: _id,
		recipeId,
		version,
	});

/** A version of a recipe next to the one before it. The route has loaded it already. */
export function useRecipeVersion(recipeId: string, version: number) {
	const workspace = useWorkspace();
	const { data } = useSuspenseQuery(
		recipeVersionQuery(workspace, recipeId, version),
	);
	if (!data) throw notFound();
	return data;
}
