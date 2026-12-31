import type { Page } from "@playwright/test";
import { admin, clickToOpen, expect, signUp, test } from "./fixtures";

const cardOf = (page: Page, username: string) =>
	page.getByRole("main").getByRole("listitem").filter({ hasText: username });

async function findUser(page: Page, username: string) {
	await page.goto(`/admin/users?search=${username}`);
	const card = cardOf(page, username);
	await expect(card).toBeVisible();
	return card;
}

test("an admin shares the role, and takes it back", async ({
	adminPage,
	page,
	user,
	workspace,
}) => {
	const me = await findUser(adminPage, admin.username);
	const giveUp = me.getByRole("button", { name: "Remove admin role" });
	await expect(giveUp).toBeDisabled();
	await expect(me).toContainText("You are the only admin.");

	const them = await findUser(adminPage, user.username);
	const makeAdmin = them.getByRole("button", { name: "Make admin" });
	const removeAdmin = them.getByRole("button", { name: "Remove admin role" });
	await clickToOpen(makeAdmin, removeAdmin);

	const administration = page.getByRole("link", { name: "Administration" });
	await page.goto(workspace.path);
	await clickToOpen(
		page.getByRole("button", { name: `${user.username}, profile` }),
		administration,
	);
	await page.goto("/admin/users");
	await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();

	await removeAdmin.click();
	await expect(makeAdmin).toBeVisible();
	await expect(
		page.getByRole("heading", { name: "This page does not exist" }),
	).toBeVisible();
});

test("a suspended person loses access in an open tab, until it's restored", async ({
	adminPage,
	page,
	user,
	workspace,
}) => {
	await page.goto(workspace.path);
	const greeting = page.getByRole("heading", { name: /^Hello/ });
	await expect(greeting).toBeVisible();

	const them = await findUser(adminPage, user.username);
	const dialog = adminPage.getByRole("alertdialog");
	await clickToOpen(them.getByRole("button", { name: "Suspend" }), dialog);
	await dialog.getByLabel("Reason").fill("Sends spam");
	await dialog.getByRole("button", { name: "Suspend" }).click();
	await expect(dialog).toBeHidden();
	await expect(them).toContainText("Reason: Sends spam");

	await expect(page).toHaveURL(/\/login/);
	const signIn = async () => {
		await page.getByLabel("Username").fill(user.username);
		await page.getByLabel("Password").fill(user.password);
		await page.getByRole("button", { name: "Sign in" }).click();
	};
	await signIn();
	await expect(page.getByRole("alert")).toHaveText(
		"This account is suspended. Ask an admin of this app.",
	);

	await them.getByRole("button", { name: "Restore access" }).click();
	await expect(them.getByRole("button", { name: "Suspend" })).toBeVisible();
	await signIn();
	await expect(greeting).toBeVisible();
});

test.describe("on a small phone", () => {
	test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

	test("the list loads more people while scrolling", async ({
		adminPage,
		browser,
		baseURL,
	}) => {
		const context = await browser.newContext({ baseURL });
		for (let count = 0; count < 30; count++) await signUp(context, baseURL);
		await context.close();

		await adminPage.goto("/admin");
		await adminPage
			.getByRole("navigation", { name: "Main places" })
			.getByRole("link", { name: "Users" })
			.click();
		const cards = adminPage.getByRole("main").getByRole("listitem");
		await expect(cards).toHaveCount(25);
		await cards.last().scrollIntoViewIfNeeded();
		await expect.poll(() => cards.count()).toBeGreaterThan(30);
		expect(
			await adminPage.evaluate(() => document.documentElement.scrollWidth),
		).toBe(320);
	});
});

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
