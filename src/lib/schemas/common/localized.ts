import { mapValues } from "es-toolkit";
import { z } from "zod";
import { atLeastOne, filledInput } from "./filled";
import { validationKey } from "./validation";

/** The languages content can be written in, best fallback first. A new one is one more entry. */
export const languageSchema = z.enum(["en", "de"]);
export type Language = z.infer<typeof languageSchema>;

/** One value per language, as in `{ en: "Garlic", de: "Knoblauch" }`. */
export type Localized<Value> = Partial<Record<Language, Value>>;

/** An object with the same content for every language, none of them missing. */
export function everyLanguage<Value extends z.ZodType>(value: Value) {
	return z.strictObject(
		mapValues(languageSchema.enum, () => value),
		validationKey("required"),
	);
}

/** For the AI, as a part of the description of each localized field. */
export const perLanguage =
	"One value per language. Send every language, a missing one is removed.";

/** What we store: any content once per language, with at least one language. */
export function localized<Value extends z.ZodType>(value: Value) {
	return atLeastOne(everyLanguage(value.optional())).describe(perLanguage);
}

/**
 * For the schema of a form only. `typed` is what the input of one language holds, such
 * as `z.string()` or `richTextCodec`, and `stored` the field of the record.
 */
export function localizedInput<
	Typed extends z.ZodType,
	Stored extends z.ZodType,
>(typed: Typed, stored: Stored) {
	return filledInput(everyLanguage(typed.optional()), stored);
}

/** The value in the reader's language, or else in the first language that has one. */
export function pickLanguage<Value>(
	values: Localized<Value> | undefined,
	language: Language,
) {
	for (const option of [language, ...languageSchema.options]) {
		const value = values?.[option];
		if (value !== undefined) return { language: option, value };
	}
}
