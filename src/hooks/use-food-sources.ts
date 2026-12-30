import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { api } from "../../convex/_generated/api";

export const foodSourcesQuery = convexQuery(api.foodImports.listSources, {});

/** Every source of foods and its last imports, live. */
export function useFoodSources() {
	return useSuspenseQuery(foodSourcesQuery).data;
}
