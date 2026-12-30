import { Button } from "#/components/ui/button";
import { m } from "#/paraglide/messages";
import { getLocale, locales, setLocale } from "#/paraglide/runtime";

export default function LocaleSwitcher() {
	const currentLocale = getLocale();

	return (
		<fieldset className="flex items-center gap-2">
			<legend className="sr-only">{m.language_label()}</legend>
			{locales.map((locale) => (
				<Button
					key={locale}
					size="sm"
					variant={locale === currentLocale ? "default" : "outline"}
					aria-pressed={locale === currentLocale}
					onClick={() => setLocale(locale)}
				>
					{locale.toUpperCase()}
				</Button>
			))}
		</fieldset>
	);
}
