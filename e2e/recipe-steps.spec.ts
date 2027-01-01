import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
	lines,
	openForm,
	paste,
	steps,
	usesOf,
	waitForRecipe,
} from "./recipe-page";

const picker = (page: Page) =>
	page.getByRole("combobox", { name: "Add an ingredient to this step" });

/** Types into the picker of a step, and takes what it offers first. */
async function use(page: Page, step: number, typed: string, offered: RegExp) {
	await picker(page)
		.nth(step - 1)
		.fill(typed);
	await expect(page.getByRole("option", { name: offered })).toBeVisible();
	await page.keyboard.press("Enter");
}

/** A form with 2 onions and two steps. */
async function startRecipe(page: Page, workspace: { path: string }) {
	await (await openForm(page, workspace)).fill("Onions two ways");
	await page.getByLabel("Add an ingredient", { exact: true }).fill("2 onions");
	await page.keyboard.press("Enter");
	await steps(page).click();
	await page.keyboard.type("Caramelize.");
	await page.getByRole("button", { name: "Add step" }).click();
	await expect(steps(page).nth(1)).toBeFocused();
	await page.keyboard.type("Grill.");
}

test("splits an ingredient across steps, and says what is left", async ({
	page,
	workspace,
}) => {
	await startRecipe(page, workspace);
	await use(page, 1, "1 onion", /Onions/);
	await expect(usesOf(page, 1)).toContainText("1 Onions");
	await expect(lines(page)).toContainText("1 not used yet");

	await use(page, 2, "onion", /Onions/);
	await expect(usesOf(page, 2)).toContainText("1 Onions");
	await expect(lines(page)).not.toContainText("not used yet");

	await usesOf(page, 1).getByRole("button", { name: "1 Onions" }).click();
	const popover = page.getByRole("dialog");
	await popover.getByRole("textbox", { name: "Amount" }).fill("3");
	await popover.getByRole("textbox", { name: "Note" }).fill("thinly sliced");
	await page.keyboard.press("Escape");
	await expect(usesOf(page, 1)).toContainText("3 Onions, thinly sliced");
	await expect(lines(page).first()).toContainText("1 more in the steps");
	await page.getByRole("button", { name: "Raise to 3" }).click();
	await expect(lines(page).first()).toContainText("3 Onions");
	await expect(lines(page).first()).not.toContainText("more in the steps");

	await use(page, 2, "200 g cheese", /Add to the ingredients/);
	await expect(lines(page).nth(1)).toContainText("200 g Cheese");
	await expect(usesOf(page, 2)).toContainText("200 g Cheese");

	await page.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Onions two ways");
	await expect(usesOf(page, 1)).toBeHidden();
	await page.getByRole("button", { name: "In the steps" }).click();
	await expect(usesOf(page, 1)).toContainText("thinly sliced");
	await page.reload();
	await expect(usesOf(page, 2)).toContainText("200 g Cheese");
});

test("assigns the ingredients that the steps name, and takes it back", async ({
	page,
	workspace,
}) => {
	await (await openForm(page, workspace)).fill("Pasta");
	await page.getByLabel("Add an ingredient", { exact: true }).focus();
	await paste(page, "200 g flour\n2 eggs\n1 onion\nsaffron");
	await expect(lines(page)).toHaveCount(4);
	await steps(page).focus();
	await paste(
		page,
		"Knead 150 g of the flour with the eggs.\n\nDust with flour, fry the onion.",
	);
	await expect(steps(page)).toHaveCount(2);
	await use(page, 1, "onion", /Onion/);

	const sort = page.getByRole("button", { name: "Auto-sort ingredients" });
	await sort.click();
	await expect(page.getByText("2 ingredients assigned to steps")).toBeVisible();
	await expect(usesOf(page, 1)).toContainText("150 g Flour");
	await expect(usesOf(page, 1)).toContainText("2 Eggs");
	await expect(usesOf(page, 2)).toContainText("50 g Flour");
	await expect(usesOf(page, 2)).not.toContainText("Onion");

	await page.getByRole("button", { name: "Undo sorting" }).click();
	await expect(usesOf(page, 1).getByRole("listitem")).toHaveCount(1);
	await expect(usesOf(page, 1)).toContainText("1 Onion");
	await expect(sort).toBeVisible();
	await page.getByRole("button", { name: "Redo sorting" }).click();
	await expect(usesOf(page, 1)).toContainText("150 g Flour");
	await expect(usesOf(page, 2)).toContainText("50 g Flour");
});

test("mentions an ingredient with an amount that follows the step", async ({
	page,
	workspace,
}) => {
	await startRecipe(page, workspace);
	await steps(page).nth(1).click();
	await page.keyboard.press("End");
	await page.keyboard.type(" Add @oni");
	await page.getByRole("menuitem", { name: "Onions" }).click();
	await expect(steps(page).nth(1)).toContainText(/Add\s+2 Onions/);
	await expect(usesOf(page, 1)).toContainText("2 Onions");

	await use(page, 1, "1 onion", /Onions/);
	await expect(steps(page).nth(1)).toContainText(/Add\s+1 Onions/);
	await page.getByRole("button", { name: "Save" }).click();
	const url = await waitForRecipe(page, "Onions two ways");
	await expect(page.getByText(/Add\s+1 Onions/)).toBeVisible();

	await page.goto(`${url}/edit`);
	await expect(steps(page).nth(1)).toContainText(/Add\s+1 Onions/);
	await page.getByRole("button", { name: "Remove: Onions" }).click();
	await page
		.getByRole("alertdialog")
		.getByRole("button", { name: "Remove" })
		.click();
	await expect(lines(page)).toHaveCount(0);
	await expect(steps(page).nth(1)).toHaveText(/Add\s+Onions/);
	await page.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Onions two ways");
	await expect(page.getByText(/Add\s+Onions/)).toBeVisible();
});
