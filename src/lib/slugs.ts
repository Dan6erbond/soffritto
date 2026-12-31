import slugify from "slugify";

/** Workspaces sit at the root of the address, so these names belong to the app. */
export const reservedSlugs = new Set([
	"admin",
	"api",
	"assets",
	"e",
	"invite",
	"login",
	"setup",
	"signup",
	"workspaces",
]);

/** Addresses for a workspace with this name, the nicest first. Never ends. */
export function* workspaceSlugs(name: string) {
	const base =
		slugify(name, { lower: true, strict: true, locale: "de" }) || "kitchen";
	if (!reservedSlugs.has(base)) yield base;
	for (let number = 2; ; number++) yield `${base}-${number}`;
}
