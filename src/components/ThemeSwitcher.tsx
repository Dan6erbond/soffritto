import { Monitor, Moon, Sun } from "lucide-react";
import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { useCookieState } from "#/hooks/use-cookie-state";
import { themes } from "#/lib/theme";
import { m } from "#/paraglide/messages";

const icons = { system: Monitor, light: Sun, dark: Moon };
const labels = {
	system: m.theme_system,
	light: m.theme_light,
	dark: m.theme_dark,
};

export default function ThemeSwitcher() {
	const [current, setTheme] = useCookieState("theme");

	return (
		<ChoiceToggle
			label={m.theme_label()}
			choices={themes}
			value={current}
			onValueChange={setTheme}
			iconLabels={labels}
		>
			{(theme) => {
				const Icon = icons[theme];
				return <Icon />;
			}}
		</ChoiceToggle>
	);
}
