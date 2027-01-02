import { expect, test } from "./fixtures";
import { lines, openForm, waitForRecipe, writeRecipe } from "./recipe-page";

test("takes a recipe as an ingredient, and never itself", async ({
	page,
	workspace,
}) => {
	const sauce = await writeRecipe(page, workspace, {
		title: "Hollandaise",
		line: "200 g butter",
	});

	await (await openForm(page, workspace)).fill("Eggs Benedict");
	const quick = page.getByLabel("Add an ingredient", { exact: true });
	await quick.fill("2 servings hollandaise");
	await page.keyboard.press("Enter");
	await expect(lines(page)).toContainText("2 Portions Hollandaise");
	await expect(lines(page)).not.toContainText("New");

	await quick.fill("1 egg");
	await page.keyboard.press("Enter");
	await lines(page).nth(1).getByRole("button", { name: /1 Egg/ }).click();
	const item = page.getByRole("combobox", { name: "Ingredient or recipe" });
	await item.fill("holl");
	await page.getByRole("option", { name: "Hollandaise" }).click();
	await expect(item).toHaveValue("Hollandaise");
	await page.getByRole("button", { name: "Done" }).click();
	await expect(lines(page).nth(1)).toContainText("1 Portion Hollandaise");
	await page.getByRole("button", { name: "Save" }).click();
	const eggs = await waitForRecipe(page, "Eggs Benedict");

	await page.getByRole("link", { name: "Hollandaise" }).first().click();
	await expect(page).toHaveURL(sauce);
	await expect(page.getByRole("link", { name: "Eggs Benedict" })).toBeVisible();

	await page.goto(`${sauce}/edit`);
	await quick.fill("1 portion eggs benedict");
	await page.keyboard.press("Enter");
	await expect(lines(page).nth(1)).toContainText("1 Portion Eggs Benedict");
	await page.getByRole("button", { name: "Save" }).click();
	await expect(
		page.getByText("already in the one that you want to add: Eggs Benedict"),
	).toBeVisible();
	await page.goto(eggs);
	await expect(page.getByRole("link", { name: "Hollandaise" })).toHaveCount(2);
});
