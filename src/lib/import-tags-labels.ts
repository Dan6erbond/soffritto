import { m } from "#/paraglide/messages";
import type { ImportTags } from "./schemas/tag";

export const importTagsLabels: Record<ImportTags, () => string> = {
	existing: m.import_tags_existing,
	all: m.import_tags_all,
};
