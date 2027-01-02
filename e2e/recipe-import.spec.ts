import type { Page } from "@playwright/test";
import { api } from "../convex/_generated/api";
import { convexAs, expect, test } from "./fixtures";
import {
	lines,
	openForm,
	steps,
	unsaved,
	usesOf,
	waitForRecipe,
} from "./recipe-page";
import { aiKey } from "./setup/ai-server";

const pageAt = (path: string) =>
	new URL(path, process.env.E2E_RECIPE_PAGES_URL).href;
const importSection = (page: Page) =>
	page.getByRole("region", { name: "Import from a link" });

async function importFrom(page: Page, path: string) {
	const section = importSection(page);
	await section
		.getByRole("textbox", { name: "Import from a link" })
		.fill(pageAt(path));
	await section.getByRole("button", { name: "Import" }).click();
}

test("imports an American recipe into a metric kitchen", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	await convex.mutation(api.workspaces.updateMeasureRegion, {
		workspaceId,
		measureRegion: "metric",
	});
	await convex.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Flour" },
		category: "baking",
		gramsPerMl: 0.53,
	});

	const title = await openForm(page, workspace);
	await importFrom(page, "/pancakes.html");
	// The first page that a new Convex reads takes a while.
	await expect(title).toHaveValue("Fluffy Test Pancakes", { timeout: 20_000 });
	await expect(lines(page)).toHaveCount(6);
	await expect(lines(page).nth(0)).toContainText("250 g Flour, all-purpose");
	await expect(lines(page).nth(2)).toContainText("355 ml Milk");
	await expect(steps(page).nth(0)).toContainText("oven to 90 °C");
	await expect(
		page.getByRole("textbox", { name: "Minutes" }).nth(1),
	).toHaveValue("30");
	await expect(page.getByRole("img", { name: "Current photo" })).toBeVisible();
	// Nothing is guessed before someone asks for it.
	await expect(usesOf(page, 1)).toBeHidden();
	await page.getByRole("button", { name: "Auto-sort ingredients" }).click();
	await expect(usesOf(page, 1)).toContainText("Flour");

	// What nobody can be sure of is marked, until someone has looked at it.
	const check = page.getByRole("button", { name: "Check", exact: true });
	await check.first().click();
	await expect(page.getByText("2 cups all-purpose flour")).toBeVisible();
	await page.getByRole("button", { name: "Yes, it is" }).click();
	await expect(
		lines(page).nth(0).getByRole("button", { name: "Check" }),
	).toHaveCount(0);

	await importSection(page).getByRole("button", { name: "Original" }).click();
	await expect(lines(page).nth(0)).toContainText("2 cups Flour");
	await expect(steps(page).nth(0)).toContainText("200°F");
	await importSection(page).getByRole("button", { name: "Converted" }).click();
	await expect(lines(page).nth(0)).toContainText("250 g Flour");

	await unsaved(page).getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Fluffy Test Pancakes");
	await expect(page.getByRole("main")).toContainText("1 hr");
	await expect(page.getByRole("link", { name: "Sam Sample" })).toHaveAttribute(
		"href",
		pageAt("/pancakes.html"),
	);

	// The same page again.
	await openForm(page, workspace);
	await importSection(page)
		.getByRole("textbox")
		.fill(`${pageAt("/pancakes.html")}?utm_source=mail`);
	await expect(
		importSection(page).getByRole("link", { name: "Fluffy Test Pancakes" }),
	).toBeVisible();
});

test("imports a German recipe, and asks before it replaces something", async ({
	page,
	workspace,
}) => {
	const title = await openForm(page, workspace);
	await title.fill("My soup");
	await importFrom(page, "/kartoffelsuppe.html");
	const dialog = page.getByRole("alertdialog");
	await dialog.getByRole("button", { name: "Cancel" }).click();
	await expect(title).toHaveValue("My soup");
	await importSection(page).getByRole("button", { name: "Import" }).click();
	await dialog.getByRole("button", { name: "Replace" }).click();
	await expect(title).toHaveValue("Kartoffelsuppe zum Testen");
	await expect(lines(page).nth(0)).toContainText("1 kg");
	await expect(steps(page)).toHaveCount(3);
	await unsaved(page).getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Kartoffelsuppe zum Testen");
	await expect(
		page.getByRole("heading", { name: "Kartoffelsuppe zum Testen" }),
	).toHaveAttribute("lang", "de");
});

test("says so if a page has no recipe, and stays usable", async ({
	page,
	workspace,
}) => {
	const title = await openForm(page, workspace);
	await importFrom(page, "/no-recipe.html");
	await expect(importSection(page).getByRole("alert")).toContainText(
		"no recipe on this page",
	);
	await title.fill("Written by hand");
	await expect(unsaved(page)).toBeVisible();
	await title.fill("");
	await importSection(page).getByRole("textbox").fill("not a link");
	await importSection(page).getByRole("button", { name: "Import" }).click();
	await expect(importSection(page)).toContainText("full address");
});

test("takes over tags that exist, and suggests the others", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	await convex.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Porridge" },
		servings: 1,
		lines: [],
		steps: [],
		tags: ["Breakfast"],
	});

	const title = await openForm(page, workspace);
	await importFrom(page, "/pancakes.html");
	await expect(title).toHaveValue("Fluffy Test Pancakes", { timeout: 20_000 });
	await expect(page.getByLabel("Breakfast", { exact: true })).toBeVisible();
	const suggested = importSection(page).getByRole("button", { name: "sweet" });
	await suggested.click();
	await expect(suggested).toBeHidden();
	await expect(page.getByLabel("sweet", { exact: true })).toBeVisible();

	await page.goto(`${workspace.path}/settings`);
	await page.getByRole("button", { name: "Also new tags" }).click();
	await expect(
		page.getByRole("button", { name: "Also new tags" }),
	).toHaveAttribute("aria-pressed", "true");
});

test("imports a recipe with AI from pasted text and clears it from the jobs button on save", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	await convex.action(api.aiProviders.create, {
		workspaceId,
		name: "Herb server",
		connection: {
			type: "openaiCompatible",
			baseUrl: process.env.E2E_AI_URL ?? "",
			apiKey: aiKey,
		},
		models: [
			{
				id: "basil-small",
				kind: "text",
				contextWindow: 32_000,
				abilities: ["tools", "photos"],
			},
		],
	});
	const [{ _id: providerId }] = await convex.query(api.aiProviders.list, {
		workspaceId,
	});
	await convex.mutation(api.aiProviders.setModels, {
		workspaceId,
		feature: "recipeImport",
		models: [{ providerId, model: "basil-small" }],
	});

	const title = await openForm(page, workspace);
	const section = importSection(page);
	await section.getByRole("tab", { name: "Text" }).click();
	await section
		.getByRole("textbox", { name: "Recipe text" })
		.fill("200 g spaghetti, 3 tomatoes. Boil and toss.");
	await section.getByRole("button", { name: "Import with AI" }).click();

	await expect(title).toHaveValue("AI Tomato Pasta", { timeout: 20_000 });
	await expect(lines(page)).toHaveCount(2);
	await expect(steps(page)).toHaveCount(1);

	// Finished import stays in the jobs button until saved.
	await expect(
		page.getByRole("button", { name: "Finished imports" }),
	).toBeVisible();

	await unsaved(page).getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "AI Tomato Pasta");
	await expect(
		page.getByRole("button", { name: "Finished imports" }),
	).toBeHidden();
});
