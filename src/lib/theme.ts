export const themes = ["system", "light", "dark"] as const;

/**
 * Runs in <head> before the first paint, and again when `data-theme` changes.
 * Only the browser knows what "system" means.
 */
export const themeScript = `(() => {
	const root = document.documentElement;
	const media = matchMedia("(prefers-color-scheme: dark)");
	const apply = () => {
		const { theme } = root.dataset;
		root.classList.toggle("dark", theme === "system" ? media.matches : theme === "dark");
	};
	apply();
	media.addEventListener("change", apply);
	new MutationObserver(apply).observe(root, { attributeFilter: ["data-theme"] });
})()`;
