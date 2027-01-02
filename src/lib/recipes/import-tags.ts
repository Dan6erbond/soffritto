import { partition, uniqBy } from "es-toolkit";
import { foldText } from "#/lib/fold-text";
import type { ImportTags } from "#/lib/schemas/tag";

/** Pages often list words for search engines, so only known tags are taken by default. */
export const importTagsOf = ({
	importTags = "existing",
}: {
	importTags?: ImportTags;
}) => importTags;

/**
 * Splits the tags of an imported recipe into those that the form takes over and those
 * that it only suggests. A tag that the workspace has is written as it is there.
 */
export function sortImportedTags(
	imported: string[],
	known: string[],
	importTags: ImportTags,
) {
	const existing = new Map(known.map((name) => [foldText(name), name]));
	const names = uniqBy(
		imported.map((name) => existing.get(foldText(name)) ?? name),
		foldText,
	);
	const [applied, suggested] = partition(
		names,
		(name) => importTags === "all" || existing.has(foldText(name)),
	);
	return { applied, suggested };
}
