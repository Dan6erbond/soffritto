import { expect, test } from "vitest";
import routeTree from "../routeTree.gen.ts?raw";
import { reservedSlugs, workspaceSlugs } from "./slugs";

test.each([
	["Our Kitchen", "our-kitchen", "our-kitchen-2"],
	["Unsere Küche", "unsere-kueche", "unsere-kueche-2"],
	["Chez Zoé & Co.", "chez-zoe-und-co", "chez-zoe-und-co-2"],
	["🍲", "kitchen", "kitchen-2"],
	["Login", "login-2", "login-3"],
])("%s becomes %s", (name, ...slugs) => {
	const [first, second] = workspaceSlugs(name);
	expect([first, second]).toEqual(slugs);
});

test("every root route is reserved", () => {
	const roots = [...routeTree.matchAll(/^\s+'\/([a-z0-9-]+)/gm)].map(
		([, root]) => root,
	);
	expect(roots).toContain("login");
	expect(roots.filter((root) => root && !reservedSlugs.has(root))).toEqual([]);
});
