import { matchesFilter } from "./filters";
import type { ListQuery } from "./query";

type Asked = {
	search: string;
	filters: ({ id: string } & Parameters<typeof matchesFilter>[2])[];
	joinOperator: ListQuery<unknown>["joinOperator"];
};

/**
 * Which records of a list with an `archived` column to read. Archived ones are left out,
 * unless a filter asks about them.
 */
export function archivedScope({
	filters,
	joinOperator,
}: Pick<Asked, "filters" | "joinOperator">): "active" | "archived" | "all" {
	const asked = filters.filter(({ id }) => id === "archived");
	if (asked.length === 0) return "active";
	// Another filter can let in what this one leaves out.
	if (joinOperator === "or" && filters.length > 1) return "all";
	const finds = (isArchived: boolean) =>
		asked.every((filter) => matchesFilter(isArchived, "boolean", filter));
	if (!finds(true)) return "active";
	return finds(false) ? "all" : "archived";
}

/**
 * What decides the order of a list. Convex finds the best matches first and archived
 * records by when they were archived, and can't sort either in another way.
 */
export function listOrder(asked: Asked): "chosen" | "bestMatch" | "archivedAt" {
	if (asked.search.trim()) return "bestMatch";
	return archivedScope(asked) === "archived" ? "archivedAt" : "chosen";
}
