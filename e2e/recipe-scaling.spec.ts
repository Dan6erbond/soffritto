import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { lines, openForm, steps, waitForRecipe } from "./recipe-page";

const servings = (page: Page) =>
	page.getByRole("textbox", { name: "Portions" });

test("cooks a recipe for more people without changing it", async ({
	page,
	workspace,
}) => {
	await (await openForm(page, workspace)).fill("Omelette");
	const quick = page.getByLabel("Add an ingredient", { exact: true });
	for (const line of ["6 eggs", "1 tsp salt", "200 g cheese"]) {
		await quick.fill(line);
		await page.keyboard.press("Enter");
	}
	await lines(page).nth(1).getByRole("button", { name: /1 tsp/ }).click();
	const growth = page.getByRole("combobox", { name: "How the amount grows" });
	await growth.fill("slower");
	await page.getByRole("option", { name: "Slower than the portions" }).click();
	await page.getByRole("button", { name: "Done" }).click();
	await steps(page).click();
	await page.keyboard.type("Whisk @egg");
	await page.getByRole("menuitem", { name: "Eggs" }).click();
	await page.getByRole("button", { name: "Save" }).click();
	const url = await waitForRecipe(page, "Omelette");

	await expect(servings(page)).toHaveValue("4");
	await page.getByRole("button", { name: "One portion more" }).click();
	await expect(servings(page)).toHaveValue("5");
	await expect(lines(page).nth(2)).toContainText("250 g");
	await servings(page).fill("8");
	await expect(page).toHaveURL(`${url}?servings=8`);
	await expect(page.getByText("Times and the size of the pan")).toBeVisible();
	await page.reload();
	await expect(lines(page)).toContainText(["12", "1¾ tsp", "400 g"]);
	await expect(page.getByText(/Whisk\s+12/)).toBeVisible();

	await page.getByRole("button", { name: "Back to 4" }).click();
	await expect(page).toHaveURL(url);
	await expect(lines(page)).toContainText(["6", "1 tsp", "200 g"]);
	await page.goto(`${url}?servings=lots`);
	await expect(servings(page)).toHaveValue("4");
	await expect(page.getByText("Without nutrition")).toBeVisible();
});
