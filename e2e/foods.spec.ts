import type { Page } from "@playwright/test";
import {
	clickToOpen,
	createInvite,
	createWorkspace,
	expect,
	test,
} from "./fixtures";

/** An import runs in the background, which takes a slow machine more than 5 seconds. */
const importing = { timeout: 20_000 };

// The first test imports the foods that the others use.
test.describe.configure({ mode: "serial" });

test("an admin imports foods, finds them and opens one", async ({
	adminPage: page,
}) => {
	await page.goto("/admin/foods");
	const table = page.getByRole("table", { name: "Foods" });
	const rows = table.getByRole("row");
	await clickToOpen(page.getByRole("button", { name: "Import" }), table);
	test.slow();
	await expect(page.getByText("33 foods, 33 new, 0 changed")).toBeVisible(
		importing,
	);
	await page.getByRole("button", { name: "Update" }).click();
	await expect(page.getByText("33 foods, 0 new, 0 changed")).toBeVisible(
		importing,
	);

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

/** A new workspace, which now starts with its onboarding. */
async function startOnboarding(page: Page, name: string) {
	await createWorkspace(page, name, "Import starter foods?");
	return new URL(page.url()).pathname.replace("/welcome/foods", "");
}

async function skipOnboarding(page: Page, name: string) {
	const path = await startOnboarding(page, name);
	await clickToOpen(
		page.getByRole("button", { name: "Skip" }),
		page.getByRole("heading", { name: /^Hello/ }),
	);
	return path;
}

test("the onboarding imports foods, once and only for the owner", async ({
	page,
	user,
	other,
}) => {
	await page.setViewportSize({ width: 375, height: 700 });
	const path = await startOnboarding(page, `Foods of ${user.username}`);
	await page.reload();
	await page.goto(`${path}/ingredients`);
	await expect(page).toHaveURL(`${path}/welcome/foods`);
	await expect(page.getByText("Start with 33 foods")).toBeVisible();
	await expect(page.getByRole("tablist")).toBeHidden();

	await clickToOpen(
		page.getByRole("button", { name: "Import" }),
		page.getByRole("heading", { name: /^Hello/ }),
	);
	await page.goto(`${path}/ingredients`);
	await expect(page.getByRole("link", { name: "Carrot" })).toBeVisible();
	await page.goto(`${path}/welcome/foods`);
	await expect(page).toHaveURL(path);

	await other.page.goto(await createInvite(page, { path }));
	await clickToOpen(
		other.page.getByRole("button", { name: "Join" }),
		other.page.getByRole("heading", { name: /^Hello/ }),
	);
});

test("a food fills in a new ingredient, and all others follow at once", async ({
	page,
	user,
}) => {
	const path = await skipOnboarding(page, `Lemons of ${user.username}`);
	await page.goto(`${path}/ingredients`);
	await page.getByRole("link", { name: "Add ingredient" }).first().click();
	const calories = page.getByRole("textbox", { name: "Calories" });
	await page.getByRole("textbox", { name: "Name", exact: true }).fill("lemo");
	await calories.fill("30");
	await page
		.getByRole("group", { name: "Starter foods" })
		.getByRole("button", { name: "Lemon", exact: true })
		.click();
	await expect(
		page.getByText("Filled in from Open Tandoor Data"),
	).toBeVisible();
	await expect(
		page.getByRole("textbox", { name: "Name (German)" }),
	).toHaveValue("Zitrone");
	await expect(page.getByRole("combobox", { name: "Category" })).toHaveValue(
		"Fruit and vegetables",
	);
	await expect(calories).toHaveValue("30");
	await page.getByRole("button", { name: "Save" }).click();

	const drawer = page.getByRole("dialog", { name: "Lemon" });
	await expect(
		drawer.getByRole("link", { name: "Open Tandoor Data" }),
	).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(drawer).toBeHidden();

	const importAll = page.getByRole("button", { name: "Import starter foods" });
	const dialog = page.getByRole("dialog", { name: "Import starter foods" });
	await importAll.click();
	await expect(dialog).toContainText("32 foods are new here.");
	await dialog.getByRole("button", { name: "Import" }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("link", { name: "Carrot" })).toBeVisible();
	await importAll.click();
	await expect(dialog).toContainText("Every starter food is already");
});

test("a food becomes an ingredient when it's picked", async ({
	page,
	user,
}) => {
	const path = await skipOnboarding(page, `Juice of ${user.username}`);
	await page.goto(`${path}/ingredients/create`);
	const field = page.getByRole("combobox", { name: "Part of" });
	const foods = page.getByRole("group", { name: "Starter foods" });
	await clickToOpen(field, page.getByText("No options found."));
	await field.fill("lemon");
	await foods.getByRole("option", { name: "Lemon", exact: true }).click();
	await expect(page.getByText("Ingredient added")).toBeVisible();
	await expect(field).toHaveValue("Lemon");

	// It's an ingredient now, so it isn't offered a second time.
	await field.fill("lemon");
	await expect(foods).toBeVisible();
	await expect(
		page.getByRole("option", { name: "Lemon", exact: true }),
	).toHaveCount(1);
	await expect(
		foods.getByRole("option", { name: "Lemon", exact: true }),
	).toHaveCount(0);
});
