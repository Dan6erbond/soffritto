import {
	clickToOpen,
	createInvite,
	createWorkspace,
	expect,
	test,
} from "./fixtures";

test("a role applies at once, and a removed person leaves the workspace", async ({
	page,
	other,
	workspace,
	user,
}) => {
	const members = `${workspace.path}/settings/members`;
	const link = await createInvite(page, workspace);
	const people = page
		.getByRole("list", { name: "Members" })
		.getByRole("listitem");
	const me = people.filter({ hasText: user.username });
	const them = people.filter({ hasText: other.username });

	// The only owner can't leave, and reads why.
	await expect(me.getByRole("button", { name: "Leave" })).toBeDisabled();
	await expect(me).toContainText("Make someone else an owner first.");

	await createWorkspace(other.page, `Kitchen of ${other.username}`);
	const home = new URL(other.page.url()).pathname;
	await other.page.goto(link);
	const greeting = other.page.getByRole("heading", { name: /^Hello/ });
	await clickToOpen(other.page.getByRole("button", { name: "Join" }), greeting);
	await other.page.goto(members);
	const theirInvites = other.page.getByRole("heading", {
		name: "Open invites",
	});
	await expect(other.page.getByText(user.username)).toBeVisible();
	await expect(theirInvites).toBeHidden();

	await them.getByRole("combobox").click();
	await page.getByRole("option", { name: "Owner" }).click();
	await expect(theirInvites).toBeVisible();
	await expect(me.getByRole("button", { name: "Leave" })).toBeEnabled();

	const dialog = page.getByRole("alertdialog");
	await clickToOpen(them.getByRole("button", { name: "Remove" }), dialog);
	await dialog.getByRole("button", { name: "Remove" }).click();
	await expect(them).toBeHidden();
	await expect(other.page).toHaveURL(home);
	await expect(greeting).toBeVisible();
});

test("someone leaves their only workspace and can create a new one", async ({
	page,
	other,
	workspace,
}) => {
	await other.page.goto(await createInvite(page, workspace));
	await clickToOpen(
		other.page.getByRole("button", { name: "Join" }),
		other.page.getByRole("heading", { name: /^Hello/ }),
	);

	await other.page.goto(`${workspace.path}/settings/members`);
	const dialog = other.page.getByRole("alertdialog");
	await clickToOpen(other.page.getByRole("button", { name: "Leave" }), dialog);
	await dialog.getByRole("button", { name: "Leave" }).click();
	await expect(other.page).toHaveURL("/workspaces/new");
	await expect(
		other.page.getByText(`You left ${workspace.name}`),
	).toBeVisible();
	await expect(
		page.getByRole("listitem").filter({ hasText: other.username }),
	).toBeHidden();
});
