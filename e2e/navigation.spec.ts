import { clickToOpen, createWorkspace, expect, test } from "./fixtures";

test("switches to another workspace, and / opens it from then on", async ({
	page,
	workspace,
}) => {
	await createWorkspace(page, `${workspace.name} 2`);
	const first = page.getByRole("menuitem", {
		name: workspace.name,
		exact: true,
	});
	await clickToOpen(
		page.getByRole("button", { name: /switch workspace/ }),
		first,
	);
	await first.click();
	await expect(
		page.getByRole("button", { name: `${workspace.name}, switch workspace` }),
	).toBeVisible();
	await expect(page).toHaveURL(workspace.path);

	await page.goto("/");
	await expect(page).toHaveURL(workspace.path);
});

test("the sidebar and the colours are right in the first page from the server", async ({
	page,
	workspace,
	user,
}) => {
	await page
		.getByRole("banner")
		.getByRole("button", { name: "Show or hide the sidebar" })
		.click();
	const dark = page.getByRole("button", { name: "Dark" });
	await clickToOpen(
		page.getByRole("button", { name: `${user.username}, profile` }),
		dark,
	);
	await dark.click();
	await expect(page.locator("html")).toHaveClass(/dark/);

	const html = await (await page.request.get(workspace.path)).text();
	expect(html).toContain('data-theme="dark"');
	expect(html).toContain('data-state="collapsed"');

	await page.reload();
	await expect(page.locator("html")).toHaveClass(/dark/);
});

test.describe("on a small phone", () => {
	test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });

	for (const [locale, more, profile] of [
		["en", "More", "profile"],
		["de", "Mehr", "Profil"],
	] as const) {
		test(`the bottom bar opens the full navigation (${locale})`, async ({
			page,
			context,
			baseURL,
			workspace,
		}) => {
			await context.addCookies([
				{ name: "PARAGLIDE_LOCALE", value: locale, url: baseURL },
			]);
			await page.goto(workspace.path);
			const sidebar = page.getByRole("dialog").first();
			await clickToOpen(page.getByRole("button", { name: more }), sidebar);
			await sidebar.getByRole("button", { name: profile }).click();
			// The colour mode fits, and nothing scrolls sideways.
			const buttons = page.getByRole("group").getByRole("button");
			await expect(buttons).toHaveCount(5);
			for (const button of await buttons.all()) {
				await expect(button).toBeInViewport({ ratio: 1 });
			}
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth),
			).toBe(320);
			await page.keyboard.press("Escape");

			await sidebar.getByRole("link", { name: "Start" }).click();
			await expect(sidebar).toBeHidden();
		});
	}
});

test("an icon button says what it does, also before signing in", async ({
	page,
}) => {
	await page.goto("/login");
	await expect(async () => {
		await page.mouse.move(0, 0);
		await page.getByRole("button", { name: "Dark" }).hover();
		await expect(page.locator("[data-slot=tooltip-content]")).toHaveText(
			"Dark",
			{ timeout: 1000 },
		);
	}).toPass();
});
