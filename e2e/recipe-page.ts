import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

export const lines = (page: Page) =>
	page
		.getByRole("list", { name: "Ingredients", exact: true })
		.getByRole("listitem");
export const steps = (page: Page) =>
	page.getByRole("textbox", { name: "What to do" });
export const unsaved = (page: Page) =>
	page.getByRole("region", { name: "Unsaved changes" });

export async function openForm(page: Page, workspace: { path: string }) {
	await page.goto(`${workspace.path}/recipes/create`);
	const title = page.getByRole("textbox", { name: "Title" });
	await expect(title).toBeEditable();
	return title;
}

/** Pastes as the clipboard does, which tests can't share between browsers. */
export async function paste(page: Page, text: string) {
	await page.evaluate((text) => {
		const clipboardData = new DataTransfer();
		clipboardData.setData("text/plain", text);
		document.activeElement?.dispatchEvent(
			new ClipboardEvent("paste", {
				clipboardData,
				bubbles: true,
				cancelable: true,
			}),
		);
	}, text);
}

/** The recipe that is open, once it's saved. */
export async function waitForRecipe(page: Page, title: string) {
	await expect(page.getByRole("heading", { name: title })).toBeVisible();
	await expect(page).toHaveURL(/\/recipes\/(?!create)[^/]+$/);
	return page.url();
}

/** A recipe with one ingredient and one step. */
export async function writeRecipe(
	page: Page,
	workspace: { path: string },
	{ title, line }: { title: string; line: string },
) {
	await (await openForm(page, workspace)).fill(title);
	await page.getByLabel("Add an ingredient", { exact: true }).fill(line);
	await page.keyboard.press("Enter");
	await steps(page).click();
	await page.keyboard.type("Stir it.");
	await page.getByRole("button", { name: "Save" }).click();
	return waitForRecipe(page, title);
}

export const usesOf = (page: Page, step: number) =>
	page.getByRole("list", { name: "Ingredients of this step" }).nth(step - 1);
