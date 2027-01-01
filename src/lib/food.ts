import { foldText } from "./fold-text";
import type { Language, Localized } from "./schemas/common/localized";
import type { FoodFields } from "./schemas/food";
import { sortNameOf } from "./sort-name";

export type FoodNames = Pick<FoodFields, "name" | "pluralName" | "aliases">;

/** Every name of a food in every language. */
export function namesOf({ name, pluralName, aliases }: FoodNames) {
	return [name, pluralName ?? {}, aliases ?? {}].flatMap((texts) =>
		Object.values(texts).flat(),
	);
}

function hasText(texts: string[], wanted: string) {
	const text = foldText(wanted.trim());
	return texts.some((other) => foldText(other) === text);
}

export function foodSearchText(food: FoodNames) {
	return [...new Set(namesOf(food))].join(" ");
}

/** Whether a food goes by this name in any language. Ignores case and accents. */
export function foodHasName(food: FoodNames, wanted: string) {
	return hasText(namesOf(food), wanted);
}

const pluralEndings = ["s", "es", "n", "en", "e", "er"];

/** Whether one is the plural of the other, in the simple cases of English and German. */
export function isPluralOf(several: string, one: string) {
	return (
		pluralEndings.some((ending) => several === one + ending) ||
		(one.endsWith("y") && several === `${one.slice(0, -1)}ies`)
	);
}

/** A food with only the names that it has in one language. */
export function foodInLanguage(
	{ name, pluralName, aliases }: FoodNames,
	language: Language,
): FoodNames {
	const only = <Value>(texts: Localized<Value> | undefined) =>
		texts?.[language] ? { [language]: texts[language] } : undefined;
	return {
		name: only(name) ?? {},
		pluralName: only(pluralName),
		aliases: only(aliases),
	};
}

/**
 * How well a food fits a name in a recipe: 2 if it has this name, 1 if it has it in the
 * singular or plural, 0 if not.
 */
export function foodFits(food: FoodNames, wanted: string) {
	if (foodHasName(food, wanted)) return 2;
	const name = foldText(wanted.trim());
	const isSimilar = namesOf(food)
		.map(foldText)
		.some((other) => isPluralOf(name, other) || isPluralOf(other, name));
	return isSimilar ? 1 : 0;
}

/** Whether something is called this in any language. */
export function isCalled(name: Localized<string>, wanted: string) {
	return hasText(Object.values(name), wanted);
}

export const foodSortName = ({ name }: Pick<FoodFields, "name">) =>
	sortNameOf(name);
