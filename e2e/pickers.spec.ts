import { api } from "#convex/api";
import { clickToOpen, convexAs, expect, test } from "./fixtures";

const FOODS = Array.from(
	{ length: 40 },
	(_, index) => `Food ${String(index + 1).padStart(2, "0")}`,
);

test("pickers load more while scrolling, and show what was picked anyway", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	const ids = [];
	for (const en of FOODS) {
		ids.push(
			await convex.mutation(api.ingredients.create, {
				workspaceId,
				name: { en },
				category: "other",
			}),
		);
	}
	const [ingredientId] = ids;
	const juice = await convex.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Juice" },
		category: "other",
		partOf: { ingredientId },
	});
	await convex.mutation(api.ingredients.archive, { workspaceId, ingredientId });

	await page.goto(`${workspace.path}/ingredients/${juice}/edit`);
	const partOf = page.getByRole("combobox", { name: "Part of" });
	await expect(partOf).toHaveValue("Food 01");

	const options = page.getByRole("option");
	await clickToOpen(partOf, options.first());
	await expect(options.first()).toHaveText("Food 02");
	const last = page.getByRole("option", { name: "Food 40" });
	await expect(last).toHaveCount(0);
	await options.last().hover();
	await page.mouse.wheel(0, 1000);
	await last.click();
	await expect(partOf).toHaveValue("Food 40");

	await partOf.fill("food 07");
	await expect(options.first()).toHaveText("Food 07");
	await expect(page.getByRole("option", { name: "Create" })).toHaveCount(0);
});

test("filters recipes by a tag that isn't among the first", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	const recipe = { workspaceId, servings: 2, lines: [], steps: [] };
	const tags = FOODS.map((name) => name.replace("Food", "Tag"));
	await convex.mutation(api.recipes.create, {
		...recipe,
		title: { en: "Early" },
		tags: tags.slice(0, 20),
	});
	await convex.mutation(api.recipes.create, {
		...recipe,
		title: { en: "Late" },
		tags: tags.slice(20),
	});
	const { page: found } = await convex.query(api.tags.search, {
		workspaceId,
		text: "Tag 40",
		paginationOpts: { numItems: 1, cursor: null },
	});

	await page.goto(`${workspace.path}/recipes?tags=in.${found[0]._id}`);
	const cards = page.getByRole("main").getByRole("listitem");
	await expect(cards).toHaveCount(1);
	await expect(cards).toContainText("Late");

	const value = page.getByRole("button", { name: "Value: Tags" });
	await clickToOpen(page.getByRole("button", { name: "Filter" }), value);
	await expect(value).toHaveText("Tag 40");
	await value.click();
	await page.getByPlaceholder("Search options").fill("tag 03");
	const options = page.getByRole("option");
	await expect(options.first()).toHaveText("Tag 03");
	await options.first().click();
	await expect(cards).toHaveCount(2);
});
