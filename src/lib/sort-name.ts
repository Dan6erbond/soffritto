import { mapValues } from "es-toolkit";
import { foldText } from "./fold-text";
import {
	type Localized,
	languageSchema,
	pickLanguage,
} from "./schemas/common/localized";

/**
 * The name to sort by in each language. Where a translation is missing, it's the name
 * that people see instead.
 */
export function sortNameOf(name: Localized<string>) {
	return mapValues(languageSchema.enum, (language) =>
		foldText(pickLanguage(name, language)?.value ?? ""),
	);
}
