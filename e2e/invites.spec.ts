import type { Page } from "@playwright/test";
import { clickToOpen, expect, newAccount, test } from "./fixtures";

/** An owner creates an invite in the drawer. Returns its link. */
async function createInvite(page: Page, workspace: { path: string }) {
	await page.goto(`${workspace.path}/settings/members`);
	const create = page.getByRole("button", { name: "Create link" });
	await clickToOpen(page.getByRole("link", { name: "Invite someone" }), create);
	await create.click();
	const link = await page.getByLabel("Invite link").inputValue();
	await page.keyboard.press("Escape");
	await expect(page).toHaveURL(`${workspace.path}/settings/members`);
	return link;
}

test("someone without an account signs up and joins", async ({
	page,
	workspace,
	user,
	browser,
	contextOptions,
	baseURL,
}) => {
	const link = await createInvite(page, workspace);
	const context = await browser.newContext({ ...contextOptions, baseURL });
	const guest = await context.newPage();
	const account = newAccount();

	await guest.goto(link);
	await expect(
		guest.getByRole("heading", { name: `Join ${workspace.name}` }),
	).toBeVisible();
	await expect(guest.getByText(user.username)).toBeVisible();
	await guest.getByRole("link", { name: "Create an account" }).click();
	await guest.getByLabel("Username").fill(account.username);
	await guest.getByLabel("Email").fill(account.email);
	await guest.getByLabel("Password").fill(account.password);
	await guest.getByRole("button", { name: "Create account" }).click();
	await expect(guest).toHaveURL(link);

	const greeting = guest.getByRole("heading", { name: /^Hello/ });
	await clickToOpen(guest.getByRole("button", { name: "Join" }), greeting);
	await expect(guest).toHaveURL(workspace.path);

	// The owner sees it without reloading: a new member, and no open invite.
	await expect(
		page.getByRole("listitem").filter({ hasText: account.username }),
	).toContainText("Member");
	await expect(page.getByText("No open invites.")).toBeVisible();

	await guest.goto(`${workspace.path}/settings/members/invite`);
	await expect(guest).toHaveURL(`${workspace.path}/settings/members`);
	await expect(guest.getByText(user.username)).toBeVisible();
	await expect(
		guest.getByRole("heading", { name: "Open invites" }),
	).toBeHidden();
	await context.close();
});

test("the owner's own invite opens the workspace, and a withdrawn one is over", async ({
	page,
	other,
	workspace,
}) => {
	const link = await createInvite(page, workspace);
	await page.goto(link);
	await expect(page).toHaveURL(workspace.path);

	await other.page.goto(link);
	await expect(other.page.getByRole("button", { name: "Join" })).toBeVisible();

	await page.goto(`${workspace.path}/settings/members`);
	const dialog = page.getByRole("alertdialog");
	await clickToOpen(page.getByRole("button", { name: "Withdraw" }), dialog);
	await dialog.getByRole("button", { name: "Withdraw" }).click();
	await expect(page.getByText("No open invites.")).toBeVisible();

	// The page of the other person was open all along.
	await expect(
		other.page.getByText("This invite was withdrawn."),
	).toBeVisible();
	await other.page.goto("/invite/guessed");
	await expect(
		other.page.getByText("This invite does not exist."),
	).toBeVisible();
});

test("the link can be copied", async ({ page, context, workspace }) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	const link = await createInvite(page, workspace);

	await page.getByRole("button", { name: "Copy link" }).click();
	await expect(page.getByText("Copied", { exact: true })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
});
