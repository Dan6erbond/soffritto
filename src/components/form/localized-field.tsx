import { type AnyFormApi, useField } from "@tanstack/react-form";
import { omit } from "es-toolkit";
import { Languages, X } from "lucide-react";
import { type PropsWithChildren, type ReactNode, useState } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { FieldError, FieldSet } from "#/components/ui/field";
import { languageName } from "#/lib/language-name";
import {
	type Language,
	type Localized,
	languageSchema,
	pickLanguage,
} from "#/lib/schemas/common/localized";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";
import { fieldContext, useFieldContext } from "./form-context";
import { useFormLanguage } from "./form-language";
import { useFieldError } from "./use-field-error";

interface LocalizedFieldProps {
	label: string;
	/** The input for one language: any of our field components, with these props. */
	children: (input: { label: string; placeholder?: string }) => ReactNode;
}

/**
 * One input per language. Starts in the reader's language, and others can be added.
 * Inside a `FormLanguageProvider`, it's only the input of the language chosen there.
 */
export function LocalizedField(props: LocalizedFieldProps) {
	const chosen = useFormLanguage();
	return chosen ? (
		<ChosenLanguage {...props} language={chosen.language} />
	) : (
		<EveryLanguage {...props} />
	);
}

function ChosenLanguage({
	label,
	language,
	children,
}: LocalizedFieldProps & { language: Language }) {
	const field = useFieldContext<Localized<unknown> | undefined>();
	const error = useFieldError();
	// What to translate, where nothing is written yet.
	const other = pickLanguage(field.state.value, language)?.value;

	return (
		<FieldSet data-invalid={!!error} className="gap-2" lang={language}>
			<LanguageInput
				// The editor keeps its text otherwise.
				key={language}
				form={field.form}
				name={`${field.name}.${language}`}
			>
				{children({
					label,
					placeholder: typeof other === "string" ? other : undefined,
				})}
			</LanguageInput>
			{error && <FieldError>{error}</FieldError>}
		</FieldSet>
	);
}

function EveryLanguage({ label, children }: LocalizedFieldProps) {
	const field = useFieldContext<Localized<unknown> | undefined>();
	const error = useFieldError();
	const values = field.state.value ?? {};
	const own = getLocale();

	const isWritten = (language: Language) => values[language] !== undefined;
	const [opened, setOpened] = useState<Language[]>(() =>
		languageSchema.options.some(isWritten) ? [] : [own],
	);
	const isShown = (language: Language) =>
		opened.includes(language) || isWritten(language);
	const shown = languageSchema.options
		.filter(isShown)
		.sort((a, b) => Number(b === own) - Number(a === own));
	const missing = languageSchema.options.filter(
		(language) => !isShown(language),
	);
	// Someone who writes in one language never has to think about languages.
	const isOnlyOwn = shown.length === 1 && shown[0] === own;

	function remove(language: Language) {
		setOpened(opened.filter((other) => other !== language));
		field.handleChange(omit(values, [language]));
	}

	return (
		<FieldSet aria-label={label} data-invalid={!!error} className="gap-2">
			{shown.map((language) => {
				const inputLabel = isOnlyOwn
					? label
					: m.field_in_language({
							field: label,
							language: languageName(language),
						});
				return (
					<div key={language} className="flex items-end gap-2">
						<div className="min-w-0 flex-1" lang={language}>
							<LanguageInput
								form={field.form}
								name={`${field.name}.${language}`}
							>
								{children({ label: inputLabel })}
							</LanguageInput>
						</div>
						{shown.length > 1 && (
							<IconTooltip
								label={m.language_remove({ language: languageName(language) })}
							>
								<Button
									variant="ghost"
									size="icon"
									onClick={() => remove(language)}
								>
									<X />
								</Button>
							</IconTooltip>
						)}
					</div>
				);
			})}
			{error && <FieldError>{error}</FieldError>}
			{missing.map((language) => (
				<Button
					key={language}
					variant="ghost"
					size="sm"
					className="self-start text-muted-foreground"
					onClick={() => setOpened([...opened, language])}
				>
					<Languages />
					{m.language_add({ language: languageName(language) })}
				</Button>
			))}
		</FieldSet>
	);
}

/** Makes the value of one language the field that the input inside reads. */
function LanguageInput({
	form,
	name,
	children,
}: PropsWithChildren<{ form: AnyFormApi; name: string }>) {
	const field = useField({ form, name });
	return (
		<fieldContext.Provider value={field}>{children}</fieldContext.Provider>
	);
}
