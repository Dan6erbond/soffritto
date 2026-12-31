import { admin, clickToOpen, expect, fillAccount, test } from "./fixtures";

// The other tests need an instance that's set up, so this runs before them all.
test("a new instance asks for its first account, which becomes the admin", async ({
	page,
}) => {
	for (const path of ["/", "/login", "/signup"]) {
		await page.goto(path);
		await expect(page).toHaveURL("/setup");
	}
	await fillAccount(page, admin);
	await expect(page).toHaveURL("/admin");
	await page.goto("/setup");
	await expect(page).toHaveURL("/workspaces/new");

	await page.goto("/admin");
	await page
		.getByRole("main")
		.getByRole("link", { name: "Create a workspace" })
		.click();

	await page.getByLabel("Name").fill("Admin kitchen");
	await page.getByRole("button", { name: "Create workspace" }).click();
	const administration = page.getByRole("link", { name: "Administration" });
	await clickToOpen(
		page.getByRole("button", { name: `${admin.username}, profile` }),
		administration,
	);
	await administration.click();
	await expect(
		page.getByRole("heading", { name: "Administration" }),
	).toBeVisible();
	await page.getByRole("link", { name: "Back to your workspace" }).click();
	await expect(page).toHaveURL("/admin-kitchen");
});
