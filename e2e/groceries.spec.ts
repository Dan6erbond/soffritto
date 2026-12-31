import type { Page } from "@playwright/test";
import { api } from "../convex/_generated/api";
import { clickToOpen, convexAs, expect, joinWorkspace, test } from "./fixtures";
import { screenshot } from "./screenshot";

/** On a phone, the panel for a desktop is hidden behind the sheet. */
const fieldOf = (page: Page) =>
	page.getByRole("searchbox", { name: "What do you need?" });
const listOf = (page: Page, name = "Groceries") =>
	page.getByRole("region", { name, exact: true });
const panelOf = (page: Page) =>
	page.getByRole("complementary", { name: "Add" });
const card = (within: ReturnType<typeof listOf>, name: string | RegExp) =>
	within.getByRole("button", { name });

/** Adds what someone types, once the page reacts. */
async function addTyped(page: Page, name: string) {
	const field = fieldOf(page);
	await expect(async () => {
		await field.fill(name);
		await field.press("Enter");
		await expect(field).toHaveValue("", { timeout: 1000 });
	}).toPass();
}

async function addIngredients(page: Page, path: string, names: string[]) {
	const convex = await convexAs(page);
	const workspace = await convex.query(api.workspaces.getBySlug, {
		slug: path.slice(1),
	});
	if (!workspace) throw new Error("No workspace");
	for (const name of names) {
		await convex.mutation(api.ingredients.create, {
			workspaceId: workspace._id,
			name: { en: name },
			category: "dairy",
		});
	}
}

test("what someone adds by name is ticked off by others, and comes back with a tap", async ({
	page,
	other,
	workspace,
}) => {
	await joinWorkspace(page, other.page, workspace);
	const address = `${workspace.path}/groceries`;
	await Promise.all([page.goto(address), other.page.goto(address)]);

	for (const name of ["Matches", "Soap", "matches"]) await addTyped(page, name);
	const [mine, theirs] = [listOf(page), listOf(other.page)];
	await expect(card(theirs, "Matches")).toHaveCount(1);

	await card(theirs, "Matches").click();
	await expect(card(mine, "Matches")).toBeHidden();
	const recent = card(panelOf(page), "Matches");
	await expect(recent).toHaveAttribute("aria-pressed", "false");
	await recent.click();
	await expect(recent).toHaveAttribute("aria-pressed", "true");
	await expect(card(theirs, "Matches")).toBeVisible();

	await card(mine, "Soap").click();
	await expect(card(mine, "Soap")).toBeHidden();
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(card(mine, "Soap")).toBeVisible();
});

test("the search finds an ingredient, and tags make a second entry of it", async ({
	page,
	workspace,
}) => {
	await addIngredients(page, workspace.path, ["Milk", "Buttermilk", "Leek"]);
	await page.goto(`${workspace.path}/groceries`);
	const [list, panel] = [listOf(page), panelOf(page)];

	await expect(async () => {
		await fieldOf(page).fill("mil");
		await expect(card(panel, "Milk")).toBeVisible({ timeout: 2000 });
	}).toPass();
	await expect(card(panel, "Add “mil”")).toBeVisible();
	await screenshot(page, "desktop-search");
	await card(panel, "Milk").click();
	await expect(card(list, "Milk")).toBeVisible();

	const input = page.getByLabel("Amount and details");
	await clickToOpen(list.getByRole("link", { name: "Details: Milk" }), input);
	await input.fill("jug");
	await input.press("Enter");
	await input.fill("2 l");
	await input.press("Enter");
	await screenshot(page, "desktop-details");
	await page.getByRole("button", { name: "Done" }).click();
	await expect(card(list, /Milk.*jug.*2 l/)).toBeVisible();

	// The same again, but with another tag.
	await clickToOpen(list.getByRole("link", { name: "Details: Milk" }), input);
	await expect(page.getByRole("button", { name: "jug" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.getByRole("button", { name: "jug" }).click();
	await input.fill("UHT");
	await input.press("Enter");
	await page.getByRole("button", { name: "Add as another entry" }).click();
	await expect(card(list, /Milk.*UHT/)).toBeVisible();
	await expect(card(list, /Milk.*jug/)).toBeVisible();

	// Amounts of the same entry add up, and nothing makes a third one.
	await addTyped(page, "1 l milk, uht");
	await expect(card(list, /Milk.*UHT.*3 l/)).toBeVisible();
	await expect(card(list, "Milk")).toHaveCount(2);
	await screenshot(page, "desktop-list");

	await fieldOf(page).fill("milk");
	await expect(card(panel, /Milk.*jug/)).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await card(panel, /Milk.*jug/).click();
	await expect(card(list, "Milk")).toHaveCount(1);
});

test("on a phone, a sheet adds what the list had before", async ({
	page,
	workspace,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await addIngredients(page, workspace.path, ["Milk", "Butter", "Buttermilk"]);
	await page.goto(`${workspace.path}/groceries`);
	const open = page.getByRole("link", { name: "What do you need?" });
	const sheet = page.getByRole("dialog", { name: "Add to Groceries" });
	await clickToOpen(open, sheet);
	const others = ["Dishwasher tablets", "Soap", "Kitchen paper", "Batteries"];
	for (const name of ["Milk", "Butter", ...others, "Candles"]) {
		await addTyped(page, name);
	}
	await expect(card(sheet, "Candles")).toHaveAttribute("aria-pressed", "true");
	await screenshot(page, "phone-added");

	// The details open over the sheet, which is still there afterwards.
	const input = page.getByLabel("Amount and details");
	await sheet.getByRole("link", { name: "Details: Butter" }).click();
	await expect(input).toBeVisible();
	await page.getByRole("button", { name: "500 g" }).click();
	await page.getByRole("button", { name: "organic" }).click();
	await screenshot(page, "phone-details");
	await page.getByRole("button", { name: "Done" }).click();
	await expect(card(sheet, /Butter.*organic.*500 g/)).toBeVisible();
	await sheet.getByRole("button", { name: "Close" }).click();
	await expect(sheet).toBeHidden();

	const list = listOf(page);
	await screenshot(page, "phone-list");
	for (const name of [...others, "Milk", "Butter", "Candles"]) {
		await card(list, name).click();
		await expect(card(list, name)).toHaveAttribute("aria-pressed", "true");
	}
	await expect(page.getByText("Nothing to buy")).toBeVisible();

	await clickToOpen(open, sheet);
	await screenshot(page, "phone-recent");
	await expect(async () => {
		await fieldOf(page).fill("but");
		await expect(card(sheet, "Buttermilk")).toBeVisible({ timeout: 2000 });
	}).toPass();
	await screenshot(page, "phone-search");
	await page.getByRole("button", { name: "Clear the search" }).click();
	for (const name of ["Candles", "Butter"]) {
		await card(sheet, name).click();
		await expect(card(sheet, name)).toHaveAttribute("aria-pressed", "true");
	}
	await sheet.getByRole("button", { name: "Close" }).click();
	await expect(card(list, "Candles")).toHaveAttribute("aria-pressed", "false");
	await expect(card(list, "Milk")).toHaveAttribute("aria-pressed", "true");
});

test("a second list has its own address and its own things", async ({
	page,
	workspace,
}) => {
	await page.goto(`${workspace.path}/groceries`);
	const name = page.getByLabel("Name");
	await clickToOpen(page.getByRole("link", { name: "Add a list" }), name);
	await name.fill("Asian store");
	await page.getByRole("button", { name: "Add a list" }).click();
	await expect(
		page.getByRole("heading", { name: "Asian store" }),
	).toBeVisible();

	await addTyped(page, "Chopsticks");
	const [asian, first] = [listOf(page, "Asian store"), listOf(page)];
	await expect(card(asian, "Chopsticks")).toBeVisible();
	await page.getByRole("main").getByRole("link", { name: "Groceries" }).click();
	await expect(first).toBeVisible();
	await expect(card(first, "Chopsticks")).toBeHidden();

	await page.getByRole("link", { name: "Asian store" }).first().click();
	await expect(asian).toBeVisible();
	const move = page.getByRole("button", { name: "Always put on Groceries" });
	const details = { name: "Details: Chopsticks" };
	await clickToOpen(asian.getByRole("link", details), move);
	await move.click();
	await expect(card(asian, "Chopsticks")).toBeHidden();
	await page.getByRole("main").getByRole("link", { name: "Groceries" }).click();
	await expect(first).toBeVisible();
	const remove = page.getByRole("button", { name: "Remove" });
	await clickToOpen(first.getByRole("link", details), remove);
	await remove.click();
	await expect(page.getByText("Nothing to buy")).toBeVisible();
	await expect(card(panelOf(page), "Chopsticks")).toHaveAttribute(
		"aria-pressed",
		"false",
	);
});
