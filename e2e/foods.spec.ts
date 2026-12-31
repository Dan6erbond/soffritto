import { clickToOpen, expect, test } from "./fixtures";

test("an admin imports foods, finds them and opens one", async ({
	adminPage: page,
}) => {
	await page.goto("/admin/foods");
	const table = page.getByRole("table", { name: "Foods" });
	const rows = table.getByRole("row");
	await clickToOpen(page.getByRole("button", { name: "Import" }), table);
	await expect(page.getByText("33 foods, 33 new, 0 changed")).toBeVisible();
	await page.getByRole("button", { name: "Update" }).click();
	await expect(page.getByText("33 foods, 0 new, 0 changed")).toBeVisible();

	// The last food is on the second page.
	await page.reload();
	await expect(table.getByRole("row", { name: "Baking Powder" })).toBeVisible();
	await expect(async () => {
		await page.mouse.wheel(0, 2000);
		await expect(rows).toHaveCount(34, { timeout: 500 });
	}).toPass();

	// Every language is searched, and the address holds the search.
	await page.getByRole("searchbox").fill("zitronensaft");
	await expect(rows).toHaveCount(2);
	await expect(page).toHaveURL(/search=zitronensaft/);
	await page.reload();
	await expect(rows).toHaveCount(2);

	const drawer = page.getByRole("dialog", { name: "Lemon Juice" });
	await clickToOpen(page.getByRole("link", { name: "Lemon Juice" }), drawer);
	await expect(drawer).toContainText("Zitronensaft");
	await expect(drawer).toContainText("1 Piece = 47 g");
	await page.keyboard.press("Escape");
	await expect(drawer).toBeHidden();
	await expect(page).toHaveURL(/\/foods\?search=zitronensaft/);

	await page.goto("/admin/foods?category=inArray.cheese");
	await expect(rows).toHaveCount(2);
	await expect(table).toContainText("Fontina");
});
