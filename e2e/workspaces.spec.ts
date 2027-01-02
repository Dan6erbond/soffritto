import { api } from "#convex/api";
import {
	clickToOpen,
	convexAs,
	createWorkspace,
	expect,
	test,
} from "./fixtures";

test("a new person creates a workspace, and / opens it from then on", async ({
	page,
	user,
}) => {
	const name = `Küche ${user.username.replace("_", " ")}`;
	const path = `/${name.toLowerCase().replace("ü", "ue").replaceAll(" ", "-")}`;

	await page.goto("/");
	await expect(page).toHaveURL("/workspaces/new");
	await page.getByLabel("Name").fill(name);
	await expect(page.getByText(`The address will be ${path}.`)).toBeVisible();
	await page.getByRole("button", { name: "Create workspace" }).click();
	await expect(page).toHaveURL(path);
	await expect(page.getByText("Workspace created")).toBeVisible();
	await expect(page).toHaveTitle(`${name} · Soffritto`);

	await page.goto("/");
	await expect(page).toHaveURL(path);
});

test("/ opens the last workspace, and another one if the cookie is wrong", async ({
	page,
	context,
	baseURL,
	workspace,
}) => {
	await createWorkspace(page, `${workspace.name} 2`);
	const second = new URL(page.url()).pathname;
	await page.goto("/");
	await expect(page).toHaveURL(second);

	// Otherwise the page may write its own cookie over this one when React starts.
	await page.goto("about:blank");
	await context.addCookies([
		{ name: "last_workspace", value: "%nowhere", url: baseURL },
	]);
	await page.goto("/");
	await expect(page).toHaveURL(workspace.path);
});

test("an owner renames the workspace, and the address stays", async ({
	page,
	workspace,
}) => {
	const name = `${workspace.name} by the sea`;
	const settings = page.getByRole("menuitem", { name: "Workspace settings" });
	await clickToOpen(
		page.getByRole("button", { name: /switch workspace/ }),
		settings,
	);
	await settings.click();
	await expect(page).toHaveTitle(`Settings · ${workspace.name} · Soffritto`);

	await expect(page.getByText("Owner", { exact: true })).toBeVisible();

	await page.getByLabel("Name").fill("");
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByRole("alert")).toHaveText("Please fill this in.");

	await page.getByLabel("Name").fill(name);
	await page.getByRole("button", { name: "Save" }).click();
	await expect(
		page
			.getByRole("navigation", { name: "Breadcrumbs" })
			.getByRole("link", { name }),
	).toBeVisible();
	await expect(page).toHaveTitle(`Settings · ${name} · Soffritto`);

	await page.reload();
	await expect(page).toHaveURL(`${workspace.path}/settings`);
	await expect(page.getByLabel("Name")).toHaveValue(name);
});

test("an unknown address and someone else's look the same", async ({
	page,
	other,
	workspace,
}) => {
	const notFound = page.getByRole("heading", {
		name: "This page does not exist",
	});
	await page.goto(`${workspace.path}/nothing-here`);
	await expect(notFound).toBeVisible();
	await page.goto("/no-such-kitchen");
	await expect(notFound).toBeVisible();

	await other.page.goto(workspace.path);
	await expect(
		other.page.getByRole("heading", { name: "This page does not exist" }),
	).toBeVisible();
});

test("a cup has the size of the region, which starts as the browser's", async ({
	page,
	workspace,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	const id = await convex.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Stock" },
		category: "other",
		nutrition: { kcal: 10 },
		gramsPerMl: 1,
		measures: [
			{ id: "mug", name: { en: "Mug" }, amount: { value: 1, unit: "cup" } },
		],
	});
	const ingredient = `${workspace.path}/ingredients/${id}`;
	await page.goto(ingredient);
	await expect(
		page.getByRole("button", { name: "1 Mug (236.6 g)" }),
	).toBeVisible();

	await page.goto(`${workspace.path}/settings`);
	const metric = page.getByRole("button", { name: "Metric" });
	await expect(async () => {
		await metric.click();
		await expect(metric).toHaveAttribute("aria-pressed", "true", {
			timeout: 1000,
		});
	}).toPass();
	await expect(page.getByText("A cup is 250 ml")).toBeVisible();
	await expect(page.getByText("Saved")).toBeVisible();
	await page.goto(ingredient);
	await expect(
		page.getByRole("button", { name: "1 Mug (250 g)" }),
	).toBeVisible();
});
