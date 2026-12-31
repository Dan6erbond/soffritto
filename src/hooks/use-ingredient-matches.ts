import { convexQuery } from "@convex-dev/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { chunk } from "es-toolkit";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

/** How many names one query looks for. */
const NAMES_AT_ONCE = 50;

/** Finds the ingredients of the workspace that go by some names, also in the plural. */
export function useIngredientMatches() {
	const { _id: workspaceId } = useWorkspace();
	const queryClient = useQueryClient();

	return async (names: string[]) => {
		const found = await Promise.all(
			chunk(names, NAMES_AT_ONCE).map((names) =>
				queryClient.fetchQuery(
					convexQuery(api.ingredients.match, { workspaceId, names }),
				),
			),
		);
		return new Map(found.flat().map((match, index) => [names[index], match]));
	};
}
