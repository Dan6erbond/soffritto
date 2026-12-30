export const themes = ["system", "light", "dark"] as const;
export type Theme = (typeof themes)[number];

const storageKey = "theme";

export function getTheme(): Theme {
	const stored = localStorage.getItem(storageKey);
	return themes.find((theme) => theme === stored) ?? "system";
}

export function setTheme(theme: Theme) {
	localStorage.setItem(storageKey, theme);
	window.dispatchEvent(new Event("themechange"));
}

export function subscribeToTheme(onChange: () => void) {
	window.addEventListener("themechange", onChange);
	return () => window.removeEventListener("themechange", onChange);
}

/** Runs in <head> before the first paint, so the page never flashes in the wrong theme. */
export const themeScript = `(() => {
	const media = matchMedia("(prefers-color-scheme: dark)");
	const apply = () => {
		const theme = localStorage.getItem("${storageKey}");
		const dark = theme === "dark" || (theme !== "light" && media.matches);
		document.documentElement.classList.toggle("dark", dark);
	};
	apply();
	media.addEventListener("change", apply);
	addEventListener("themechange", apply);
	addEventListener("storage", apply);
})()`;
