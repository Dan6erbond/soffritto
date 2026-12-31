import { clickToOpen, expect, joinWorkspace, test } from "./fixtures";

test("what someone adds by name is ticked off by others, and comes back with a tap", async ({
	page,
	other,
	workspace,
}) => {
	await joinWorkspace(page, other.page, workspace);
	const address = `${workspace.path}/groceries`;
	await Promise.all([page.goto(address), other.page.goto(address)]);

	const field = page.getByLabel("What do you need?");
	for (const name of ["Matches", "Soap", "matches"]) {
		await field.fill(name);
		await field.press("Enter");
		await expect(field).toHaveValue("");
	}
	const cards = (name: string, on = page) =>
		on.getByRole("button", { name, exact: false });
	const theirs = cards("Matches", other.page);
	await expect(theirs).toHaveCount(1);
	await expect(theirs).toHaveAttribute("aria-pressed", "false");

	await theirs.click();
	const mine = cards("Matches");
	await expect(mine).toHaveAttribute("aria-pressed", "true");
	await mine.click();
	await expect(theirs).toHaveAttribute("aria-pressed", "false");

	await cards("Soap").click();
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(cards("Soap")).toHaveAttribute("aria-pressed", "false");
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

	const field = page.getByLabel("What do you need?");
	await field.fill("Chopsticks");
	await field.press("Enter");
	const chopsticks = page.getByRole("button", { name: "Chopsticks" });
	await expect(chopsticks).toBeVisible();
	await page.getByRole("main").getByRole("link", { name: "Groceries" }).click();
	await expect(page.getByRole("heading", { name: "Groceries" })).toBeVisible();
	await expect(chopsticks).toBeHidden();

	await page.getByRole("link", { name: "Asian store" }).first().click();
	const details = page.getByRole("link", { name: "Details: Chopsticks" });
	const move = page.getByRole("button", { name: "Always put on Groceries" });
	await clickToOpen(details, move);
	await move.click();
	await expect(chopsticks).toBeHidden();
	await page.getByRole("main").getByRole("link", { name: "Groceries" }).click();
	await expect(page.getByRole("heading", { name: "Groceries" })).toBeVisible();
	const remove = page.getByRole("button", { name: "Remove" });
	await clickToOpen(details, remove);
	await remove.click();
	await expect(chopsticks).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByText("Nothing to buy")).toBeVisible();
});
