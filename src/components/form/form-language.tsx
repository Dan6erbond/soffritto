import { Languages } from "lucide-react";
import {
	createContext,
	type PropsWithChildren,
	useContext,
	useState,
} from "react";
import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { DropdownMenuItem } from "#/components/ui/dropdown-menu";
import { languageName } from "#/lib/language-name";
import {
	type Language,
	type Localized,
	languageSchema,
} from "#/lib/schemas/common/localized";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";

interface FormLanguage {
	/** What every `LocalizedField` of the form shows. */
	language: Language;
	setLanguage: (language: Language) => void;
	/** The languages that the form is written in. */
	used: Language[];
	missing: Language[];
}

const FormLanguageContext = createContext<FormLanguage | undefined>(undefined);

/** Undefined in a form that shows all languages at once. */
export const useFormLanguage = () => useContext(FormLanguageContext);

/** For a component that only works in a form with one language at a time. */
export function useChosenLanguage() {
	const chosen = useFormLanguage();
	if (!chosen) throw new Error("This needs a FormLanguageProvider.");
	return chosen.language;
}

/** Shows a form in one language, and switches all its texts at once. */
export function FormLanguageProvider({
	title,
	children,
}: PropsWithChildren<{
	/** A text that has every language the record is written in. */
	title: Localized<string> | undefined;
}>) {
	const own = getLocale();
	const written = languageSchema.options.filter((option) => title?.[option]);
	const [language, setLanguage] = useState<Language>(
		written.length === 0 || written.includes(own) ? own : written[0],
	);
	const isUsed = (option: Language) =>
		option === language || written.includes(option);

	return (
		<FormLanguageContext
			value={{
				language,
				setLanguage,
				used: languageSchema.options.filter(isUsed),
				missing: languageSchema.options.filter((option) => !isUsed(option)),
			}}
		>
			{children}
		</FormLanguageContext>
	);
}

/** Switches between the languages of a form. Nothing while there's only one. */
export function FormLanguageSwitch() {
	const chosen = useFormLanguage();
	if (!chosen || chosen.used.length < 2) return null;
	const { language, setLanguage, used } = chosen;
	return (
		<ChoiceToggle
			label={m.language_label()}
			choices={used}
			value={language}
			onValueChange={setLanguage}
		>
			{languageName}
		</ChoiceToggle>
	);
}

/** Entries for the menu of a form, one for each language it isn't written in. */
export function AddTranslationItems() {
	const { missing = [], setLanguage } = useFormLanguage() ?? {};
	return missing.map((language) => (
		<DropdownMenuItem key={language} onClick={() => setLanguage?.(language)}>
			<Languages />
			{m.translation_add({ language: languageName(language) })}
		</DropdownMenuItem>
	));
}
