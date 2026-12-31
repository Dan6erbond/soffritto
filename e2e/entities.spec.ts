import { devices, type Page } from "@playwright/test";
import { api } from "#convex/api";
import { convexAs, expect, test } from "./fixtures";

const field = (page: Page) => page.getByRole("combobox", { name: "Part of" });

/** Adds ingredients without the form. Returns the id of each. */
async function addIngredients(
	page: Page,
	workspace: { path: string },
	names: string[],
) {
	const convex = await convexAs(page);
	const all = await convex.query(api.workspaces.list, {});
	const workspaceId = all.find(
		({ slug }) => workspace.path === `/${slug}`,
	)?._id;
	if (!workspaceId) throw new Error("No workspace");
	const add = (name: string) =>
		convex.mutation(api.ingredients.create, {
			workspaceId,
			name: { en: name },
			category: "produce",
			nutrition: { kcal: 29 },
		});
	const ids = [];
	for (const name of names) ids.push(await add(name));
	return { convex, workspaceId, ids };
}

test("picks an ingredient by typing, and creates a missing one on the way", async ({
	page,
	workspace,
}) => {
	await addIngredients(page, workspace, ["Lemon", "Lentils"]);
	await page.goto(`${workspace.path}/ingredients/create`);
	const drawer = page.getByRole("dialog", { name: "Add ingredient" });
	await drawer
		.getByRole("textbox", { name: "Name", exact: true })
		.fill("Lemon juice");

	await field(page).click();
	await expect(page.getByRole("option")).toHaveText(["Lemon", "Lentils"]);
	await field(page).pressSequentially("lem");
	await expect(page.getByRole("option")).toHaveText(["Lemon", "Create “lem”"]);
	await page.keyboard.press("Enter");
	await expect(field(page)).toHaveValue("Lemon");

	await field(page).fill("Lime");
	await page.getByRole("option", { name: "Create “Lime”" }).click();
	const inner = page.getByRole("dialog", { name: "Add ingredient" }).last();
	const name = inner.getByRole("textbox", { name: "Name", exact: true });
	await expect(name).toHaveValue("Lime");
	await inner.getByRole("combobox", { name: "Category" }).fill("fruit");
	await page.keyboard.press("Enter");
	await inner.getByRole("button", { name: "Save" }).click();

	await expect(drawer).toHaveCount(1);
	await expect(field(page)).toHaveValue("Lime");
	await expect(
		drawer.getByRole("textbox", { name: "Name", exact: true }),
	).toHaveValue("Lemon juice");
	await drawer
		.getByRole("textbox", { name: "Weight from one whole (g)" })
		.fill("30,5");
	await drawer.getByRole("combobox", { name: "Category" }).fill("fruit");
	await page.keyboard.press("Enter");
	await drawer.getByRole("button", { name: "Save" }).click();

	const shown = page.getByRole("dialog", { name: "Lemon juice" });
	await expect(shown).toContainText("30.5 g from one whole");
	const badge = shown.getByRole("link", { name: "Lime" });
	const preview = page.locator("[data-slot=hover-card-content]");
	// The drawer is still sliding in, and can move away from under the mouse.
	await expect(async () => {
		await page.mouse.move(0, 0);
		await badge.hover();
		await expect(preview).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(preview).toContainText("Fruit and vegetables");
	await badge.click();
	await expect(page.getByRole("dialog", { name: "Lime" })).toBeVisible();
});

test("an archived ingredient isn't offered, but stays where it was picked", async ({
	page,
	workspace,
}) => {
	const { convex, workspaceId, ids } = await addIngredients(page, workspace, [
		"Lemon",
		"Lemon zest",
	]);
	const [whole, ingredientId] = ids;
	if (!whole || !ingredientId) throw new Error("Not added");
	await convex.mutation(api.ingredients.update, {
		workspaceId,
		ingredientId,
		partOf: { ingredientId: whole },
	});
	await convex.mutation(api.ingredients.archive, {
		workspaceId,
		ingredientId: whole,
	});

	await page.goto(`${workspace.path}/ingredients/${ingredientId}/edit`);
	await expect(field(page)).toHaveValue("Lemon");
	await field(page).fill("lem");
	await expect(page.getByRole("option")).toHaveText(["Create “lem”"]);
});

test("mentions an ingredient in a text", async ({ page, workspace }) => {
	const { convex, workspaceId, ids } = await addIngredients(page, workspace, [
		"Garlic",
		"Leek",
	]);
	const [garlic, leek] = ids;
	if (!garlic || !leek) throw new Error("Not added");
	await page.goto(`${workspace.path}/ingredients/${leek}/edit`);
	const notes = page.getByRole("textbox", { name: "Notes" });
	await notes.click();
	await notes.pressSequentially("Good with @gar");
	await page.getByRole("menuitem", { name: "Garlic" }).click();
	await expect(notes).toHaveText(/Good with\s+Garlic/);
	await page.getByRole("button", { name: "Save" }).click();

	const drawer = page.getByRole("dialog", { name: "Leek" });
	await expect(drawer.getByRole("link", { name: "Garlic" })).toBeVisible();
	// The text follows a new name.
	await convex.mutation(api.ingredients.update, {
		workspaceId,
		ingredientId: garlic,
		name: { en: "Wild garlic" },
	});
	await drawer.getByRole("link", { name: "Wild garlic" }).click();
	await expect(page.getByRole("dialog", { name: "Wild garlic" })).toBeVisible();
});

test.describe("on a phone", () => {
	const { viewport, userAgent, hasTouch, isMobile } = devices["Pixel 7"];
	test.use({ viewport, userAgent, hasTouch, isMobile });

	test("a tap on a badge opens the preview, with a link", async ({
		page,
		workspace,
	}) => {
		const { convex, workspaceId, ids } = await addIngredients(page, workspace, [
			"Lemon",
			"Lemon zest",
		]);
		const [whole, ingredientId] = ids;
		if (!whole || !ingredientId) throw new Error("Not added");
		await convex.mutation(api.ingredients.update, {
			workspaceId,
			ingredientId,
			partOf: { ingredientId: whole },
		});
		await page.goto(`${workspace.path}/ingredients/${ingredientId}`);
		const badge = page
			.getByRole("dialog", { name: "Lemon zest" })
			.getByRole("link", { name: "Lemon", exact: true });
		const preview = page.getByRole("dialog", { name: "Lemon", exact: true });
		await expect(badge).toBeVisible();
		await badge.tap();
		await expect(preview).toContainText("Calories");
		await expect(page).toHaveURL(new RegExp(`${ingredientId}$`));
		await preview.getByRole("link", { name: "Open" }).tap();
		await expect(page).toHaveURL(new RegExp(`${whole}$`));
		await expect(preview).toHaveCount(1);
	});
});
