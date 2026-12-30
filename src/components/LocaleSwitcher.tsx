import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { m } from "#/paraglide/messages";
import { getLocale, locales, setLocale } from "#/paraglide/runtime";

export default function LocaleSwitcher() {
	return (
		<ChoiceToggle
			label={m.language_label()}
			choices={locales}
			value={getLocale()}
			onValueChange={(locale) => void setLocale(locale)}
		>
			{(locale) => locale.toUpperCase()}
		</ChoiceToggle>
	);
}
