import { expect, test } from "./fixtures";

test("people without the role don't find the pages for admins", async ({
	page,
	workspace,
	user,
}) => {
	await page.goto("/admin");
	await expect(
		page.getByRole("heading", { name: "This page does not exist" }),
	).toBeVisible();

	await page.goto(workspace.path);
	const signOut = page.getByRole("button", { name: "Sign out" });
	await page.getByRole("button", { name: `${user.username}, profile` }).click();
	await expect(signOut).toBeVisible();
	await expect(page.getByRole("link", { name: "Administration" })).toBeHidden();
});

test("nobody can set up an instance a second time", async ({ page }) => {
	await page.goto("/setup");
	await expect(page).toHaveURL("/login");
});
