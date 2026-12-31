import type { Page } from "@playwright/test";
import { plainToRichText } from "#/lib/schemas/rich-text";
import { api } from "#convex/api";
import { clickToOpen, convexAs, expect, test } from "./fixtures";
import { lines } from "./recipe-page";

const text = (en: string) => ({ en: JSON.stringify(plainToRichText(en)) });
const newLine = (id: string, name: string, value: number) => ({
	id,
	item: {
		newIngredient: { name: { en: name }, category: "produce" as const },
	},
	amount: { value, unit: "g" as const },
	isOptional: false,
});

/** A recipe that was changed once, by functions. */
async function seedHistory(page: Page, workspace: { path: string }) {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	const recipeId = await convex.mutation(api.recipes.create, {
		workspaceId,
		title: { en: "Leek soup" },
		servings: 4,
		tags: ["Quick"],
		lines: [
			newLine("leek", "Leek", 500),
			newLine("potato", "Potato", 200),
			newLine("cream", "Cream", 100),
		],
		steps: [
			{ id: "cut", text: text("Cut the leek into rings"), minutes: 5 },
			{ id: "cook", text: text("Cook everything") },
		],
	});
	const recipe = await convex.query(api.recipes.get, {
		workspaceId,
		id: recipeId,
	});
	if (!recipe) throw new Error("No recipe");
	const [leek, potato] = recipe.lines;
	const [cut, cook] = recipe.steps;
	await convex.mutation(api.recipes.update, {
		workspaceId,
		recipeId,
		servings: 6,
		tags: ["Winter"],
		lines: [
			potato,
			{ ...leek, amount: { value: 700, unit: "g" } },
			newLine("salt", "Salt", 5),
		],
		steps: [
			{ ...cut, text: text("Cut the leek into thin rings"), minutes: 10 },
			cook,
		],
	});
	return `${workspace.path}/recipes/${recipeId}`;
}

test("shows what changed in a recipe, and restores an old version", async ({
	page,
	workspace,
}) => {
	const address = await seedHistory(page, workspace);
	await page.goto(address);
	const versions = page.getByRole("list", { name: "Versions" });
	await clickToOpen(page.getByRole("link", { name: "History" }), versions);
	await expect(versions.getByRole("listitem")).toHaveCount(2);

	await versions.getByRole("link", { name: /^Changed: / }).click();
	const changes = page.getByRole("region", { name: "What changed" });
	await expect(changes).toContainText(/Portions\s*4\s*changed to\s*6/);
	await expect(changes).toContainText(/500 g Leek\s*changed to\s*700 g Leek/);
	await expect(changes).toContainText("Added5 g Salt");
	await expect(changes).toContainText("Removed100 g Cream");
	await expect(changes.getByRole("insertion").getByText("thin")).toBeVisible();
	await expect(page.getByText("Current version")).toBeVisible();

	await versions.getByRole("link", { name: "Created" }).click();
	await expect(changes).toBeHidden();
	await page.reload();
	await page.getByRole("button", { name: "Restore" }).click();
	const question = page.getByRole("alertdialog");
	await question.getByRole("button", { name: "Restore" }).click();
	await expect(page).toHaveURL(address);
	await expect(page.getByRole("dialog")).toBeHidden();
	await expect(lines(page)).toContainText(["500 g", "200 g", "100 g"]);

	await clickToOpen(page.getByRole("link", { name: "History" }), versions);
	await expect(versions.getByRole("listitem")).toHaveCount(3);
});

test("shows one version at a time on a phone", async ({ page, workspace }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const address = await seedHistory(page, workspace);
	await page.goto(`${address}/history`);
	const versions = page.getByRole("list", { name: "Versions" });
	const back = page.getByRole("link", { name: "All versions" });
	await clickToOpen(versions.getByRole("link", { name: "Created" }), back);
	await expect(versions).toBeHidden();
	await back.click();
	await expect(versions).toBeVisible();

	await page.goto(`${address}/history/12`);
	await expect(page.getByText("This page does not exist")).toBeVisible();
});
