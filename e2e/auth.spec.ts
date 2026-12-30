import type { Page } from "@playwright/test";
import { expect, newAccount, test } from "./fixtures";

async function createAccount(
	page: Page,
	account: ReturnType<typeof newAccount>,
) {
	await page.getByLabel("Username").fill(account.username);
	await page.getByLabel("Email").fill(account.email);
	await page.getByLabel("Password").fill(account.password);
	await page.getByRole("button", { name: "Create account" }).click();
}

test("signs up, signs out and signs in again", async ({ page }) => {
	const account = newAccount();
	const greeting = page.getByRole("heading", {
		name: `Hello, ${account.username}`,
	});

	await page.goto("/signup");
	await createAccount(page, account);
	await expect(greeting).toBeVisible();

	await page.getByRole("button", { name: "Sign out" }).click();
	await expect(page).toHaveURL("/login");

	await page.getByLabel("Username").fill(account.username);
	await page.getByLabel("Password").fill("not-the-password");
	await page.getByRole("button", { name: "Sign in" }).click();
	await expect(page.getByRole("alert")).toHaveText(
		"The username or password is wrong.",
	);

	await page.getByLabel("Password").fill(account.password);
	await page.getByRole("button", { name: "Sign in" }).click();
	await expect(greeting).toBeVisible();
});

test("moves to the first mistake in a form", async ({ page }) => {
	await page.goto("/signup");
	await page.getByLabel("Username").fill("anna");
	await page.getByRole("button", { name: "Create account" }).click();
	await expect(page.getByLabel("Email")).toBeFocused();
});

test("asks for sign-in first, then opens the page", async ({ page }) => {
	await page.goto("/?from=link");
	await expect(page).toHaveURL(/\/login\?redirect=/);

	await page.getByRole("link", { name: "Create an account" }).click();
	// Both pages have a username field, so wait for the right one.
	await expect(
		page.getByRole("heading", { name: "Create an account" }),
	).toBeVisible();
	const account = newAccount();
	await createAccount(page, account);
	await expect(page).toHaveURL("/?from=link");
});

test("stays signed in after a reload", async ({ page, user }) => {
	await page.goto("/");
	const greeting = page.getByRole("heading", {
		name: `Hello, ${user.username}`,
	});
	await expect(greeting).toBeVisible();
	await page.reload();
	await expect(greeting).toBeVisible();
});

test("never leaves the app after sign-in", async ({ page, user }) => {
	await page.goto("/login?redirect=//example.com");
	await expect(page).toHaveURL("/");
	await expect(
		page.getByRole("heading", { name: `Hello, ${user.username}` }),
	).toBeVisible();
});

test.describe("with a German browser", () => {
	test.use({ locale: "de-CH" });

	test("speaks German", async ({ page }) => {
		await page.goto("/signup");
		await expect(page.locator("html")).toHaveAttribute("lang", "de");
		await page.getByLabel("Benutzername").fill("ä");
		await page.getByRole("button", { name: "Konto erstellen" }).click();
		await expect(page.getByRole("alert").first()).toHaveText(
			"Verwende 3 bis 30 Zeichen.",
		);
	});
});

test("remembers the language someone picks", async ({ page }) => {
	await page.goto("/login");
	await page.getByRole("button", { name: "DE", exact: true }).click();
	await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();

	await page.goto("/signup");
	await expect(page).toHaveURL("/signup");
	// What the server sends, before any script runs in the browser.
	const response = await page.request.get("/signup");
	expect(await response.text()).toContain("Konto erstellen");
});
