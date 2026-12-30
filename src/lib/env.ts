function required(name: string, value: string | undefined) {
	if (!value) {
		throw new Error(
			`${name} is not set. \`npm run dev\` writes it to .env.local; a build needs it in the environment.`,
		);
	}
	return value;
}

/** Settings of the app. Vite puts them in at build time, so each name is written out in full. */
export const env = {
	get convexUrl() {
		return required("VITE_CONVEX_URL", import.meta.env.VITE_CONVEX_URL);
	},
	get convexSiteUrl() {
		return required(
			"VITE_CONVEX_SITE_URL",
			import.meta.env.VITE_CONVEX_SITE_URL,
		);
	},
};
