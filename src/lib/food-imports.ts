import type { ListedFoodImport } from "./schemas/food-data";

/** An import that broke off without a word counts as failed after this time. */
export const IMPORT_TIMEOUT = 5 * 60 * 1000;

export function foodImportState({
	finishedAt,
	failedAt,
}: Pick<ListedFoodImport, "finishedAt" | "failedAt">) {
	if (finishedAt) return "finished";
	return failedAt ? "failed" : "running";
}
