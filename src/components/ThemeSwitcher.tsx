import { Monitor, Moon, Sun } from "lucide-react";
import { ChoiceToggle } from "#/components/choices/choice-toggle";
import { useCookieState } from "#/hooks/use-cookie-state";
import { themes } from "#/lib/theme";
import { m } from "#/paraglide/messages";

const options = {
	system: { icon: Monitor, label: m.theme_system },
	light: { icon: Sun, label: m.theme_light },
	dark: { icon: Moon, label: m.theme_dark },
};

export default function ThemeSwitcher() {
	const [current, setTheme] = useCookieState("theme");

	return (
		<ChoiceToggle
			label={m.theme_label()}
			choices={themes}
			value={current}
			onValueChange={setTheme}
		>
			{(theme) => {
				const { icon: Icon, label } = options[theme];
				return (
					<>
						<Icon />
						<span className="sr-only">{label()}</span>
					</>
				);
			}}
		</ChoiceToggle>
	);
}
