import type { Page } from "@playwright/test";
import { api } from "#convex/api";
import { convexAs, expect, test } from "./fixtures";

const cards = (page: Page) => page.getByRole("main").getByRole("listitem");

async function openForm(page: Page, workspace: { path: string }) {
	await page.goto(`${workspace.path}/ingredients`);
	const name = page.getByRole("textbox", { name: "Name", exact: true });
	// A link, so it also works before React runs.
	await page.getByRole("link", { name: "Add ingredient" }).first().click();
	await expect(name).toBeEditable();
	return name;
}

async function pickCategory(page: Page, category: string) {
	await page.getByRole("combobox", { name: "Category" }).fill(category);
	await page.getByRole("option", { name: category }).click();
}

/** Adds an ingredient with only what it needs, and goes back to the list. */
async function addIngredient(
	page: Page,
	workspace: { path: string },
	{ name, category }: { name: string; category: string },
) {
	await (await openForm(page, workspace)).fill(name);
	await pickCategory(page, category);
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByRole("dialog", { name })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page).toHaveTitle(/^Ingredients · /);
}

test("adds an ingredient in two languages, and changes only what was edited", async ({
	page,
	user,
	workspace,
}) => {
	const name = await openForm(page, workspace);
	await page.getByRole("button", { name: "Save" }).click();
	await expect(name).toBeFocused();
	await expect(page.getByText("Please fill this in.")).toHaveCount(2);

	await name.fill("Garlic");
	await page.getByRole("button", { name: "Add German" }).first().click();
	await page.getByRole("textbox", { name: "Name (German)" }).fill("Knoblauch");
	await pickCategory(page, "Herbs and spices");
	await page.getByRole("textbox", { name: "Other names" }).fill("Ail");
	await page.getByRole("textbox", { name: "Calories" }).fill("149,5");
	await page.getByRole("textbox", { name: "Notes" }).click();
	await page.keyboard.type("Keep it ");
	await page.keyboard.press("ControlOrMeta+b");
	await page.keyboard.type("dry");
	await page.getByRole("button", { name: "Save" }).click();

	const drawer = page.getByRole("dialog", { name: "Garlic" });
	await expect(drawer).toContainText("Ail");
	await expect(drawer).toContainText("149.5");
	await expect(drawer).not.toContainText("Protein");
	await page.reload();
	await expect(drawer.getByRole("strong")).toHaveText("dry");
	await expect(page).toHaveTitle(/^Garlic · Ingredients · /);
	await expect(drawer.getByText(user.username)).toHaveCount(2);
	await drawer.getByRole("button", { name: "now" }).first().hover();
	const { format } = new Intl.DateTimeFormat("en", { dateStyle: "full" });
	await expect(page.getByText(format())).toBeVisible();
	await page.mouse.move(0, 0);

	await drawer.getByRole("link", { name: "Edit" }).click();
	const notes = page.getByRole("textbox", { name: "Notes" });
	await expect(notes).toHaveText("Keep it dry");
	await page.getByRole("textbox", { name: "Calories" }).clear();
	await page.getByRole("button", { name: "Save" }).click();
	await expect(drawer).toContainText("Keep it dry");
	await expect(drawer).not.toContainText("Calories");
});

test("points to an ingredient that has the name already", async ({
	page,
	workspace,
}) => {
	await addIngredient(page, workspace, { name: "Leek", category: "Other" });
	await (await openForm(page, workspace)).fill("leek");
	const drawer = page.getByRole("dialog");
	await drawer.getByRole("link", { name: "Leek" }).click();
	await expect(page.getByRole("dialog", { name: "Leek" })).toBeVisible();
});

test("search, filters and sorting stay in the address, also behind a drawer", async ({
	page,
	workspace,
}) => {
	await addIngredient(page, workspace, { name: "Milk", category: "Dairy" });
	await addIngredient(page, workspace, { name: "Leek", category: "Other" });
	await addIngredient(page, workspace, { name: "Butter", category: "Dairy" });
	await expect(cards(page)).toHaveText([/Butter/, /Leek/, /Milk/]);

	await page.getByRole("combobox", { name: "Sort by" }).click();
	await page.getByRole("option", { name: "Added" }).click();
	await expect(cards(page)).toHaveText([/Butter/, /Leek/, /Milk/]);
	await page.getByRole("button", { name: "Sort ascending" }).click();
	await expect(cards(page)).toHaveText([/Milk/, /Leek/, /Butter/]);

	await page.getByRole("button", { name: "Filter" }).click();
	await page.getByRole("button", { name: "Add filter" }).click();
	await page.getByRole("button", { name: "Value: Category" }).click();
	await page.getByRole("option", { name: "Dairy and eggs" }).click();
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await expect(cards(page)).toHaveText([/Milk/, /Butter/]);

	const filtered = page.url();
	await cards(page).getByRole("link", { name: "Butter" }).click();
	await expect(page.getByRole("dialog", { name: "Butter" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page).toHaveURL(filtered);
	await page.reload();
	await expect(cards(page)).toHaveText([/Milk/, /Butter/]);

	await page.getByRole("searchbox", { name: "Search" }).fill("mil");
	await expect(cards(page)).toHaveText([/Milk/]);
	const sort = page.getByRole("combobox", { name: "Sort by" });
	await expect(sort).toBeDisabled();
	await expect(sort).toContainText("Best match");
	await page.reload();
	await expect(page.getByRole("searchbox", { name: "Search" })).toHaveValue(
		"mil",
	);
	await expect(cards(page)).toHaveText([/Milk/]);
	await page.getByRole("searchbox", { name: "Search" }).clear();
	await expect(sort).toContainText("Added");
	await expect(cards(page)).toHaveText([/Milk/, /Butter/]);
});

test("archives an ingredient, finds it with the filter and restores it", async ({
	page,
	workspace,
}) => {
	await addIngredient(page, workspace, { name: "Leek", category: "Other" });
	await cards(page).getByRole("link", { name: "Leek" }).click();
	const drawer = page.getByRole("dialog", { name: "Leek" });
	await drawer.getByRole("button", { name: "Archive" }).click();
	await expect(drawer).toContainText("Archived");
	await page.keyboard.press("Escape");
	await expect(page.getByText("No ingredients yet")).toBeVisible();

	await page.getByRole("searchbox", { name: "Search" }).fill("leek");
	await expect(page.getByText("Nothing found")).toBeVisible();

	await page.goto(`${workspace.path}/ingredients?archived=eq.true`);
	await expect(page.getByRole("combobox", { name: "Sort by" })).toContainText(
		"Recently archived",
	);
	await cards(page).getByRole("link", { name: "Leek" }).click();
	await drawer.getByRole("button", { name: "Restore" }).click();
	await expect(drawer.getByRole("button", { name: "Archive" })).toBeVisible();
	await page.goto(`${workspace.path}/ingredients`);
	await expect(cards(page)).toHaveText([/Leek/]);
});

test("the first page comes from the server, and an unknown address says so", async ({
	page,
	workspace,
	other,
}) => {
	await addIngredient(page, workspace, { name: "Leek", category: "Other" });
	const list = await page.request.get(`${workspace.path}/ingredients`);
	expect(await list.text()).toContain("Leek");
	const id = await page
		.getByRole("link", { name: "Leek" })
		.getAttribute("href");

	await page.goto(`${workspace.path}/ingredients/nothing`);
	await expect(page.getByText("This page does not exist")).toBeVisible();
	await other.page.goto(id ?? "");
	await expect(other.page.getByText("This page does not exist")).toBeVisible();
});

test("loads more while scrolling, and keeps the place behind a drawer", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list);
	for (let number = 10; number < 70; number++) {
		await convex.mutation(api.ingredients.create, {
			workspaceId,
			name: { en: `Spice ${number}` },
			category: "herbs_and_spices",
		});
	}
	await page.goto(`${workspace.path}/ingredients`);
	const last = cards(page).getByRole("link", { name: "Spice 69" });
	await expect(async () => {
		await page.mouse.wheel(0, 2000);
		await expect(last).toBeInViewport({ timeout: 500 });
	}).toPass();
	await expect(cards(page)).toHaveCount(60);

	await last.click();
	await expect(page.getByRole("dialog", { name: "Spice 69" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toBeHidden();
	await expect(last).toBeInViewport();
});

test("weighs measures through each other, and shows the nutrition of one", async ({
	page,
	workspace,
}) => {
	await (await openForm(page, workspace)).fill("Garlic");
	await pickCategory(page, "Fruit and vegetables");
	await page.getByRole("textbox", { name: "Calories" }).fill("150");

	const amounts = page.getByRole("textbox", { name: "How much one is" });
	const units = page.getByRole("combobox", { name: "Unit" });
	const names = page.getByRole("textbox", { name: "Measure" });
	const addMeasure = async (name: string, amount: string, unit?: string) => {
		await page.getByRole("button", { name: "Add measure" }).click();
		await names.last().fill(name);
		await amounts.last().fill(amount);
		if (!unit) return;
		await units.last().click();
		await page.getByRole("option", { name: unit, exact: true }).click();
	};
	await addMeasure("Bunch", "");
	await addMeasure("Clove", "4,5");
	await addMeasure("Bulb", "10", "Clove");

	// What comes after a removed measure keeps its values.
	const remove = page.getByRole("button", { name: "Remove measure" });
	await remove.first().click();
	await expect(amounts).toHaveCount(2);
	await expect(amounts.first()).toHaveValue("4,5");
	await expect(units.last()).toContainText("Clove");

	// A clove can't be made of the bulb that is made of cloves.
	await units.first().click();
	await page.getByRole("option", { name: "Bulb", exact: true }).click();
	await page.getByRole("button", { name: "Save" }).click();
	await expect(
		page.getByText("This measure leads back to itself.").first(),
	).toBeVisible();
	await units.first().click();
	await page.getByRole("option", { name: "g", exact: true }).click();
	await names.first().fill("Toe");
	await page.getByRole("button", { name: "Save" }).click();

	const drawer = page.getByRole("dialog", { name: "Garlic" });
	await expect(drawer).toContainText("1 Toe = 4.5 g");
	await expect(drawer).toContainText("1 Bulb = 10 Toe");
	await drawer.getByRole("button", { name: "1 Bulb (45 g)" }).click();
	await expect(drawer).toContainText("67.5");

	await drawer.getByRole("link", { name: "Edit" }).click();
	// The bulb is still counted in the measure that goes.
	await remove.first().click();
	await expect(remove).toHaveCount(1);
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("This measure no longer exists.")).toBeVisible();
	await remove.click();
	await page.getByRole("button", { name: "Save" }).click();
	await expect(drawer).toContainText("150");
	await expect(drawer).not.toContainText("Toe");
});

/** A small picture that the browser draws, so the upload has something real to shrink. */
const drawPhoto = async (page: Page, name: string) => {
	const base64 = await page.evaluate(() => {
		const canvas = document.createElement("canvas");
		canvas.width = 2400;
		canvas.height = 1200;
		canvas.getContext("2d")?.fillRect(0, 0, 1200, 1200);
		return canvas.toDataURL("image/png").split(",")[1] ?? "";
	});
	return { name, mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
};

test("uploads a photo, shows it in the list, and removes it", async ({
	page,
	workspace,
}) => {
	await (await openForm(page, workspace)).fill("Garlic");
	await pickCategory(page, "Herbs and spices");
	const input = page.locator("input[type=file]");
	await input.setInputFiles({
		name: "drawing.svg",
		mimeType: "image/svg+xml",
		buffer: Buffer.from("<svg/>"),
	});
	await expect(
		page.getByText("Choose a JPEG, PNG or WebP photo."),
	).toBeVisible();

	await input.setInputFiles(await drawPhoto(page, "garlic.png"));
	await expect(page.getByRole("img", { name: "garlic.png" })).toBeVisible();
	await expect(page.getByText("Uploaded", { exact: true })).toBeAttached();
	await page.getByRole("button", { name: "Save" }).click();

	const drawer = page.getByRole("dialog", { name: "Garlic" });
	const photo = drawer.locator("img");
	await expect
		.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
		.toBe(1600);
	await page.keyboard.press("Escape");
	await expect(cards(page).locator("img")).toBeVisible();

	await cards(page).getByRole("link", { name: "Garlic" }).click();
	await drawer.getByRole("link", { name: "Edit" }).click();
	await expect(page.getByRole("img", { name: "Current photo" })).toBeVisible();
	await page.getByRole("button", { name: "Remove photo" }).click();
	await page.getByRole("button", { name: "Save" }).click();
	await expect(drawer.getByRole("link", { name: "Edit" })).toBeVisible();
	await expect(photo).toHaveCount(0);
});

test.describe("on a phone", () => {
	test.use({ hasTouch: true, isMobile: true });

	test("takes a photo with the camera", async ({ page, workspace }) => {
		await (await openForm(page, workspace)).fill("Garlic");
		await pickCategory(page, "Herbs and spices");
		const picture = await drawPhoto(page, "camera.png");
		const chooser = page.waitForEvent("filechooser");
		await page.getByRole("button", { name: "Take a photo" }).click();
		await (await chooser).setFiles(picture);
		await expect(page.getByText("Uploaded", { exact: true })).toBeAttached();
		await page.getByRole("button", { name: "Save" }).click();
		await expect(
			page.getByRole("dialog", { name: "Garlic" }).locator("img"),
		).toBeVisible();
	});
});
