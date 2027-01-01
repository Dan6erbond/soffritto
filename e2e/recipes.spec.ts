import { devices } from "@playwright/test";
import { clickToOpen, expect, test } from "./fixtures";
import { drawPhoto } from "./photos";
import {
	lines,
	openForm,
	paste,
	steps,
	unsaved,
	waitForRecipe,
	writeRecipe,
} from "./recipe-page";

/** A PDF with empty pages in A4. */
function makePdf(pages: number) {
	const kids = Array.from({ length: pages }, (_, index) => `${index + 3} 0 R`);
	const objects = [
		"<< /Type /Catalog /Pages 2 0 R >>",
		`<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages} >>`,
		...kids.map(
			() => "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>",
		),
	];
	let text = "%PDF-1.4\n";
	const offsets = objects.map((object, index) => {
		const offset = text.length;
		text += `${index + 1} 0 obj\n${object}\nendobj\n`;
		return `${String(offset).padStart(10, "0")} 00000 n \n`;
	});
	const size = objects.length + 1;
	const start = text.length;
	text += `xref\n0 ${size}\n0000000000 65535 f \n${offsets.join("")}`;
	text += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
	return Buffer.from(text);
}

test("writes a recipe with only the keyboard, in English and German", async ({
	page,
	workspace,
}) => {
	await (await openForm(page, workspace)).focus();
	await page.keyboard.type("Aglio e olio");
	await page.getByLabel("Add an ingredient", { exact: true }).focus();
	for (const line of [
		"2 garlic cloves",
		"2 Knoblauchzehen, fein gehackt",
		"2 EL Olivenöl",
		"1,5 dl Milch",
		"salt to taste",
	]) {
		await page.keyboard.type(line);
		await page.keyboard.press("Enter");
	}
	await expect(lines(page)).toHaveCount(5);
	await expect(lines(page).nth(0)).toContainText("2 Cloves Garlic");
	await expect(lines(page).nth(1)).toContainText(
		"2 Cloves Knoblauch, fein gehackt",
	);
	await expect(lines(page).nth(2)).toContainText("2 tbsp Olivenöl");
	await expect(lines(page).nth(3)).toContainText("1.5 dl Milch");
	await expect(lines(page).nth(4)).toContainText("Salt, to taste");

	await page.getByRole("button", { name: /^1\.5 dl Milch/ }).press("Enter");
	const amount = page.getByRole("textbox", { name: "Amount" });
	await expect(amount).toBeFocused();
	await amount.fill("2");
	await page.keyboard.press("Enter");
	await expect(lines(page).nth(3)).toContainText("2 dl Milch");

	await steps(page).focus();
	await page.keyboard.type("Fry the garlic.");
	await page.getByRole("button", { name: "Add step" }).press("Enter");
	await expect(steps(page).nth(1)).toBeFocused();
	await page.keyboard.type("Add the rest.");
	await page.getByRole("textbox", { name: "Minutes" }).nth(1).fill("75");
	await page.getByRole("combobox", { name: "Tags" }).fill("Quick");
	await expect(page.getByRole("option", { name: "Quick" })).toBeVisible();
	await page.keyboard.press("Enter");
	await page.getByRole("button", { name: "Save" }).press("Enter");

	await waitForRecipe(page, "Aglio e olio");
	const recipe = page.getByRole("main");
	await expect(recipe).toContainText("Fry the garlic.");
	await expect(recipe).toContainText("1 hr 15 min");
	await expect(recipe).toContainText("Quick");
	await expect(lines(page).nth(2)).toContainText("Olivenöl");
});

test("creates a line and a step for each one in a pasted recipe", async ({
	page,
	workspace,
}) => {
	await (await openForm(page, workspace)).fill("Pancakes");
	await page.getByLabel("Add an ingredient", { exact: true }).focus();
	await paste(page, "- 200 g flour\n- 3 eggs\n\n- something odd (2)\n");
	await expect(lines(page)).toHaveCount(3);
	await expect(lines(page).nth(0)).toContainText("200 g Flour");

	await steps(page).click();
	await paste(page, "1. Mix it.\n\n2. Rest it.\n\n3. Fry it.");
	await expect(steps(page)).toHaveText(["Mix it.", "Rest it.", "Fry it."]);
	await page.getByRole("button", { name: "Remove step 2" }).click();
	await expect(steps(page)).toHaveText(["Mix it.", "Fry it."]);

	await page.getByRole("button", { name: "New: Eggs" }).click();
	await page.getByRole("combobox", { name: "Category" }).fill("Eggs");
	await page.getByRole("option", { name: "Eggs" }).click();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Pancakes");
	await expect(page.getByRole("main")).toContainText("Fry it.");
});

test("tells active time from waiting", async ({ page, workspace }) => {
	await (await openForm(page, workspace)).fill("Satay");
	await steps(page).click();
	await paste(page, "Cover the tofu.\n\nFry it.\n\nSimmer the sauce.");
	await expect(steps(page)).toHaveCount(3);
	const minutes = page.getByRole("textbox", { name: "Minutes" });
	await minutes.nth(0).fill("720");
	await page.getByRole("button", { name: "Marinating" }).nth(0).click();
	await minutes.nth(1).fill("20");
	await page.getByRole("button", { name: "Cooking" }).nth(1).click();
	await minutes.nth(2).fill("60");
	await page.getByRole("switch", { name: "Hands-off" }).nth(1).click();
	await page.getByRole("button", { name: "Save" }).click();

	await waitForRecipe(page, "Satay");
	const recipe = page.getByRole("main");
	await expect(recipe).toContainText("13 hr 20 min");
	await expect(recipe).toContainText("20 min active");
	await expect(recipe).toContainText("Start ahead");
});

test("keeps the pages that a recipe is from", async ({ page, workspace }) => {
	await (await openForm(page, workspace)).fill("Grandma's cake");
	const input = page.locator("input[type=file][multiple]");
	await input.setInputFiles({
		name: "notes.txt",
		mimeType: "text/plain",
		buffer: Buffer.from("no"),
	});
	await expect(page.getByText(/Choose a JPEG, PNG or WebP/)).toBeVisible();
	await input.setInputFiles([
		await drawPhoto(page, "card.png"),
		{
			name: "page.pdf",
			mimeType: "application/pdf",
			buffer: makePdf(3),
		},
	]);
	await expect(page.getByText("page.pdf")).toBeVisible();
	await expect(page.getByText(/^Uploading/)).toHaveCount(0);
	await expect
		.poll(() =>
			page.evaluate(() =>
				Object.keys(localStorage).some((key) => key.endsWith(":recipe:new")),
			),
		)
		.toBe(true);
	await page.getByRole("button", { name: "Save" }).click();

	await waitForRecipe(page, "Grandma's cake");
	expect(
		await page.evaluate(() =>
			Object.keys(localStorage).some((key) => key.endsWith(":recipe:new")),
		),
	).toBe(false);
	const main = page.getByRole("main");
	await expect(main.getByRole("link", { name: "card.png" })).toBeVisible();
	const drawer = page.getByRole("dialog");
	await main.getByRole("link", { name: "card.png" }).click();
	await expect(drawer.getByRole("img", { name: "card.png" })).toBeVisible();
	await expect(page).toHaveURL(/fileId=/);
	await drawer.getByRole("button", { name: "Close" }).click();
	await expect(drawer).toBeHidden();
	await expect(page).not.toHaveURL(/fileId=/);

	await main.getByRole("link", { name: "page.pdf" }).click();
	const first = drawer.getByRole("region", { name: "Page 1" });
	await expect(first.locator("canvas")).toBeVisible();
	await expect(first).toBeInViewport({ ratio: 1 });
	const zoomIn = drawer.getByRole("button", { name: "Zoom in" });
	const isUncut = async () => {
		const [toolbar, area, shown] = await Promise.all([
			zoomIn.boundingBox(),
			drawer.boundingBox(),
			first.boundingBox(),
		]);
		if (!toolbar || !area || !shown) return false;
		return shown.y >= toolbar.y + toolbar.height && shown.x >= area.x;
	};
	expect(await isUncut()).toBe(true);
	for (let step = 0; step < 5; step++) await zoomIn.click();
	await expect(drawer).toContainText("400%");
	await expect.poll(isUncut).toBe(true);
	await drawer.getByRole("region", { name: "Page 3" }).scrollIntoViewIfNeeded();
	await expect(
		drawer.getByRole("region", { name: "Page 3" }).locator("canvas"),
	).toBeVisible();

	await page.reload();
	await expect(first.locator("canvas")).toBeVisible();
	const href = await drawer
		.getByRole("link", { name: "Open in a new tab" })
		.getAttribute("href");
	const file = await page.request.get(href ?? "");
	expect(file.headers()["content-type"]).toBe("application/pdf");
	await drawer.getByRole("button", { name: "Close" }).click();
	await expect(drawer).toBeHidden();

	await main.getByRole("link", { name: "Edit" }).click();
	await page.getByRole("button", { name: "Remove card.png" }).click();
	await page.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Grandma's cake");
	await expect(main.getByRole("link", { name: "page.pdf" })).toBeVisible();
	await expect(main.getByRole("link", { name: "card.png" })).toHaveCount(0);
	await main.getByRole("link", { name: "Edit" }).click();
	await expect(
		page.getByRole("button", { name: "Remove page.pdf" }),
	).toBeVisible();
	await expect(
		page.getByRole("alertdialog", { name: "Continue where you left off?" }),
	).toBeHidden();
});

test("leaves nothing behind after a discarded recipe", async ({
	page,
	workspace,
}) => {
	const title = await openForm(page, workspace);
	await expect(unsaved(page)).toBeHidden();
	await title.fill("Mistake");
	await page.getByLabel("Add an ingredient", { exact: true }).fill("1 unicorn");
	await page.keyboard.press("Enter");
	await unsaved(page).getByRole("button", { name: "Discard" }).click();
	const dialog = page.getByRole("alertdialog");
	await dialog.getByRole("button", { name: "Discard" }).click();
	await expect(title).toHaveValue("");
	await expect(unsaved(page)).toBeHidden();

	await page.goto(`${workspace.path}/ingredients`);
	await expect(page.getByText("No ingredients yet")).toBeVisible();
	await openForm(page, workspace);
	await expect(dialog).toBeHidden();
});

test("offers what someone was writing when they closed the tab", async ({
	page,
	workspace,
	context,
}) => {
	await (await openForm(page, workspace)).fill("Half a recipe");
	await steps(page).click();
	await page.keyboard.type("Start.");
	await page.getByRole("link", { name: "Ingredients" }).first().click();
	await page.getByRole("button", { name: "Stay" }).click();
	await expect
		.poll(() => page.evaluate(() => JSON.stringify(localStorage)))
		.toContain("Start.");
	await page.close();

	const next = await context.newPage();
	await next.goto(`${workspace.path}/recipes/create`);
	await next.getByRole("button", { name: "Continue" }).click();
	await expect(next.getByRole("textbox", { name: "Title" })).toHaveValue(
		"Half a recipe",
	);
	await expect(steps(next)).toHaveText("Start.");
	await next.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(next, "Half a recipe");
	await openForm(next, workspace);
	await expect(next.getByRole("alertdialog")).toBeHidden();
});

test("keeps the changes of two people who edit the same recipe", async ({
	page,
	workspace,
	context,
}) => {
	const url = await writeRecipe(page, workspace, {
		title: "Risotto",
		line: "200 g rice",
	});
	const other = await context.newPage();
	await Promise.all([page.goto(`${url}/edit`), other.goto(`${url}/edit`)]);

	const title = page.getByRole("textbox", { name: "Title" });
	await expect(title).toBeEditable();
	await title.fill("Risotto bianco");
	await other.getByLabel("Add an ingredient", { exact: true }).fill("1 onion");
	await other.keyboard.press("Enter");
	await page.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Risotto bianco");
	await other.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(other, "Risotto bianco");
	await expect(lines(page).getByRole("link", { name: "Onion" })).toBeVisible();
});

test("translates a recipe with one switch", async ({ page, workspace }) => {
	const title = await openForm(page, workspace);
	await title.fill("Bread");
	await clickToOpen(
		page.getByRole("button", { name: "More options" }),
		page.getByRole("menuitem", { name: /German/ }),
	);
	await page.getByRole("menuitem", { name: /German/ }).click();
	await expect(title).toHaveValue("");
	await title.fill("Brot");
	await page.getByRole("button", { name: "English" }).click();
	await expect(title).toHaveValue("Bread");
	await page.getByRole("button", { name: "Save" }).click();
	await waitForRecipe(page, "Bread");
	await page.goto(`${workspace.path}/recipes?q=brot`);
	await expect(page.getByRole("link", { name: "Bread" })).toBeVisible();
});

test("finds recipes, shows them at their ingredients and mentions them", async ({
	page,
	workspace,
}) => {
	const restoreDraft = page.getByRole("alertdialog", {
		name: "Continue where you left off?",
	});
	const url = await writeRecipe(page, workspace, {
		title: "Pesto",
		line: "1 bunch basil",
	});
	await writeRecipe(page, workspace, {
		title: "Toast",
		line: "2 Scheiben Brot",
	});

	await page.goto(`${workspace.path}/recipes`);
	const cards = page.getByRole("main").getByRole("listitem");
	await expect(cards).toHaveCount(2);
	await page.getByRole("searchbox", { name: "Search" }).fill("basil");
	await expect(cards).toHaveCount(1);
	await expect(cards).toContainText("Pesto");

	await page.goto(url);
	await lines(page).getByRole("link", { name: "Basil" }).click();
	const drawer = page.getByRole("dialog", { name: "Basil" });
	await expect(drawer.getByRole("link", { name: "Pesto" })).toBeVisible();

	const title = await openForm(page, workspace);
	await expect(steps(page)).toBeEditable();
	await expect(restoreDraft).toBeHidden();
	await expect(title).toHaveValue("");
	await steps(page).click();
	await page.keyboard.type("Serve with @Pes");
	await page.getByRole("menuitem", { name: "Pesto" }).click();
	await expect(steps(page)).toContainText("Pesto");
});

test.describe("on a phone", () => {
	const { defaultBrowserType: _, ...phone } = devices["iPhone 13"];
	test.use(phone);

	test("keeps the bar for saving within reach", async ({ page, workspace }) => {
		await (await openForm(page, workspace)).fill("Soup");
		await expect(unsaved(page)).toBeInViewport({ ratio: 1 });
		await page
			.getByLabel("Add an ingredient", { exact: true })
			.fill("2 garlic cloves");
		await page.keyboard.press("Enter");
		await page.getByRole("button", { name: "New: Garlic, Clove" }).tap();
		const sheet = page.getByRole("dialog", { name: "New in your ingredients" });
		await sheet.getByRole("textbox", { name: /Weight of one/ }).fill("5");
		await page.keyboard.press("Escape");
		await page.getByRole("button", { name: "Save" }).tap();
		await waitForRecipe(page, "Soup");
		const width = await page.evaluate(
			() => document.documentElement.scrollWidth,
		);
		expect(width).toBeLessThanOrEqual(390);
	});
});
