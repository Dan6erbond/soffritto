import { getLocale } from "#/paraglide/runtime";
import type { Language } from "./schemas/common/localized";

/** What a language is called in the reader's language. */
export const languageName = (language: Language) =>
	new Intl.DisplayNames([getLocale()], { type: "language" }).of(language) ??
	language;
