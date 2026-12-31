import { mapValues } from "es-toolkit";
import { foldText } from "./fold-text";
import { languageSchema, pickLanguage } from "./schemas/common/localized";
import type { FoodFields } from "./schemas/food";

/** Every name of a food in every language, for the search. */
export function foodSearchText({
	name,
	pluralName,
	aliases,
}: Pick<FoodFields, "name" | "pluralName" | "aliases">) {
	const names = [name, pluralName ?? {}, aliases ?? {}].flatMap((texts) =>
		Object.values(texts).flat(),
	);
	return [...new Set(names)].join(" ");
}

/**
 * The name to sort by in each language. Where a translation is missing, it's the name
 * that people see instead.
 */
export function foodSortName({ name }: Pick<FoodFields, "name">) {
	return mapValues(languageSchema.enum, (language) =>
		foldText(pickLanguage(name, language)?.value ?? ""),
	);
}
