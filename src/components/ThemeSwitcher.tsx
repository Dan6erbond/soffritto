import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "#/components/ui/button";
import { getTheme, setTheme, subscribeToTheme, themes } from "#/lib/theme";
import { m } from "#/paraglide/messages";

const options = {
	system: { icon: Monitor, label: m.theme_system },
	light: { icon: Sun, label: m.theme_light },
	dark: { icon: Moon, label: m.theme_dark },
};

export default function ThemeSwitcher() {
	const current = useSyncExternalStore(
		subscribeToTheme,
		getTheme,
		() => "system",
	);

	return (
		<fieldset className="flex items-center gap-2">
			<legend className="sr-only">{m.theme_label()}</legend>
			{themes.map((theme) => {
				const { icon: Icon, label } = options[theme];
				return (
					<Button
						key={theme}
						size="icon-sm"
						variant={theme === current ? "default" : "outline"}
						aria-pressed={theme === current}
						aria-label={label()}
						onClick={() => setTheme(theme)}
					>
						<Icon />
					</Button>
				);
			})}
		</fieldset>
	);
}
