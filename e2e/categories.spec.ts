import { clickToOpen, createInvite, expect, test } from "./fixtures";

test("an order made with mouse and keyboard applies to everyone, and can be reset", async ({
	page,
	other,
	workspace,
}) => {
	const link = await createInvite(page, workspace);
	await other.page.goto(link);
	await clickToOpen(
		other.page.getByRole("button", { name: "Join" }),
		other.page.getByRole("heading", { name: /^Hello/ }),
	);

	const address = `${workspace.path}/settings/categories`;
	const [mine, theirs] = [page, other.page].map((each) =>
		each.getByRole("list", { name: "Categories" }).getByRole("listitem"),
	);
	await Promise.all([page.goto(address), other.page.goto(address)]);
	await expect(theirs.first()).toHaveText("Fruit and vegetables");

	const dairy = page.getByRole("button", { name: "Move: Dairy and eggs" });
	const reset = page.getByRole("button", { name: "Reset" });
	await dairy.hover();
	await page.mouse.down();
	const top = await mine.first().boundingBox();
	await page.mouse.move(top?.x ?? 0, top?.y ?? 0, { steps: 10 });
	await page.mouse.up();
	await expect(mine.first()).toHaveText("Dairy and eggs");
	await expect(theirs.first()).toHaveText("Dairy and eggs");

	await dairy.press("Space");
	await expect(
		page.getByText(/^Grabbed Dairy and eggs, position 1/),
	).toBeAttached();
	await page.keyboard.press("ArrowDown");
	await expect(page.getByText(/^Dairy and eggs, position 2/)).toBeAttached();
	await page.keyboard.press("Space");
	await expect(theirs.nth(1)).toHaveText("Dairy and eggs");
	await expect(theirs.first()).toHaveText("Fruit and vegetables");

	await page.goto(`${workspace.path}/ingredients/create`);
	await page.getByRole("combobox", { name: "Category" }).click();
	await expect(page.getByRole("option").nth(1)).toHaveText("Dairy and eggs");

	await page.goto(address);
	const dialog = page.getByRole("alertdialog");
	await clickToOpen(reset, dialog);
	await dialog.getByRole("button", { name: "Reset" }).click();
	await expect(mine.nth(1)).not.toHaveText("Dairy and eggs");
	await expect(theirs.nth(1)).not.toHaveText("Dairy and eggs");
	await expect(reset).toBeHidden();
});
