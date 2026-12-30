import { mapValues } from "es-toolkit";
import { foldText } from "./fold-text";
import { languageSchema, pickLanguage } from "./schemas/common/localized";
import type { FoodFields } from "./schemas/food";

/** Every name of a food in every language. */
function namesOf({
	name,
	pluralName,
	aliases,
}: Pick<FoodFields, "name" | "pluralName" | "aliases">) {
	return [name, pluralName ?? {}, aliases ?? {}].flatMap((texts) =>
		Object.values(texts).flat(),
	);
}

export function foodSearchText(food: Parameters<typeof namesOf>[0]) {
	return [...new Set(namesOf(food))].join(" ");
}

/** Whether a food goes by this name in any language. Ignores case and accents. */
export function foodHasName(
	food: Parameters<typeof namesOf>[0],
	wanted: string,
) {
	const name = foldText(wanted.trim());
	return namesOf(food).some((other) => foldText(other) === name);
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
