import { randomBytes } from "node:crypto";
import {
	type BrowserContext,
	test as base,
	expect,
	type Locator,
	type Page,
} from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import { api } from "#convex/api";
import { aiKey } from "./setup/ai-server";

export { expect };

/** Details for an account that no other test uses. */
export function newAccount() {
	const username = `cook_${randomBytes(6).toString("hex")}`;
	return {
		username,
		email: `${username}@example.com`,
		password: "correct-horse-battery",
	};
}

/** The first account, which e2e/instance.setup.ts creates. */
export const admin = {
	username: "admin",
	email: "admin@example.com",
	password: "correct-horse-battery",
};

/** Fills in the form for a new account and sends it. */
export async function fillAccount(page: Page, account: typeof admin) {
	await page.getByLabel("Username").fill(account.username);
	await page.getByLabel("Email").fill(account.email);
	await page.getByLabel("Password").fill(account.password);
	await page.getByRole("button", { name: "Create account" }).click();
}

/** Clicks until `target` is open, because a click before React runs does nothing. */
export async function clickToOpen(button: Locator, target: Locator) {
	await expect(async () => {
		// The button can be gone already, while what it opens is still loading.
		if (!(await target.isVisible())) await button.click({ timeout: 1000 });
		await expect(target).toBeVisible({ timeout: 1000 });
	}).toPass();
}

/** Calls our functions as the person on `page`, for data that a test only needs to be there. */
export async function convexAs(page: Page) {
	const response = await page.request.get("/api/auth/convex/token");
	const { token } = await response.json();
	const convex = new ConvexHttpClient(process.env.E2E_CONVEX_URL ?? "");
	convex.setAuth(token);
	return convex;
}

/** Fills in the form for a new workspace, and waits for the page that opens. */
export async function createWorkspace(
	page: Page,
	name: string,
	heading: string | RegExp = /^Hello/,
) {
	await page.goto("/workspaces/new");
	await page.getByLabel("Name").fill(name);
	await page.getByRole("button", { name: "Create workspace" }).click();
	await expect(page.getByRole("heading", { name: heading })).toBeVisible();
}

/** An owner creates an invite in the drawer. Returns its link. */
export async function createInvite(page: Page, workspace: { path: string }) {
	await page.goto(`${workspace.path}/settings/members`);
	const create = page.getByRole("button", { name: "Create link" });
	await clickToOpen(page.getByRole("link", { name: "Invite someone" }), create);
	await create.click();
	const link = await page.getByLabel("Invite link").inputValue();
	await page.keyboard.press("Escape");
	await expect(page).toHaveURL(`${workspace.path}/settings/members`);
	return link;
}

export const messageBox = (page: Page) =>
	page.getByRole("textbox", { name: "Message" });

/** Types a message and sends it, as soon as the page is ready for it. */
export async function askInChat(page: Page, text: string) {
	await expect(async () => {
		await messageBox(page).fill(text);
		await expect(page.getByRole("button", { name: "Send" })).toBeEnabled({
			timeout: 1000,
		});
	}).toPass();
	await messageBox(page).press("Enter");
}

type Fixtures = {
	/** A new user of this test's own, already signed in on `page`. */
	user: ReturnType<typeof newAccount>;
	/** A new workspace of `user`, open on `page`. */
	workspace: { name: string; path: string };
	/** The address of the chat of `workspace`, which has a provider with one model. */
	chat: string;
	/** The browser of the admin, already signed in. */
	adminPage: Page;
	/** The browser of another new user, already signed in. */
	other: ReturnType<typeof newAccount> & { page: Page };
};

export async function signUp(context: BrowserContext, baseURL = "") {
	const account = newAccount();
	// The context shares its cookies with its pages, so this signs them in.
	const response = await context.request.post("/api/auth/sign-up/email", {
		headers: { Origin: baseURL ?? "" },
		data: { ...account, name: account.username },
	});
	expect(response.ok(), await response.text()).toBe(true);
	return account;
}

export const test = base.extend<Fixtures>({
	user: async ({ context, baseURL }, use) => {
		await use(await signUp(context, baseURL));
	},
	workspace: async ({ page, user }, use) => {
		// Its own name, so that no other test takes the address.
		const name = `Kitchen ${user.username.replace("_", " ")}`;
		await createWorkspace(page, name);
		await use({ name, path: new URL(page.url()).pathname });
	},
	chat: async ({ page, workspace }, use) => {
		const convex = await convexAs(page);
		const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
		await convex.action(api.aiProviders.create, {
			workspaceId,
			name: "Herb server",
			connection: {
				type: "openaiCompatible",
				baseUrl: process.env.E2E_AI_URL ?? "",
				apiKey: aiKey,
			},
			models: [
				{
					id: "basil-small",
					kind: "text",
					contextWindow: 32000,
					abilities: ["photos", "tools"],
				},
			],
		});
		const [{ _id: providerId }] = await convex.query(api.aiProviders.list, {
			workspaceId,
		});
		await convex.mutation(api.aiProviders.setModels, {
			workspaceId,
			feature: "chat",
			models: [{ providerId, model: "basil-small" }],
		});
		await use(`${workspace.path}/chat`);
	},
	adminPage: async ({ browser, contextOptions, baseURL }, use) => {
		const context = await browser.newContext({ ...contextOptions, baseURL });
		const response = await context.request.post("/api/auth/sign-in/username", {
			headers: { Origin: baseURL ?? "" },
			data: { username: admin.username, password: admin.password },
		});
		expect(response.ok(), await response.text()).toBe(true);
		await use(await context.newPage());
		await context.close();
	},
	other: async ({ browser, contextOptions, baseURL }, use) => {
		const context = await browser.newContext({ ...contextOptions, baseURL });
		const account = await signUp(context, baseURL);
		await use({ ...account, page: await context.newPage() });
		await context.close();
	},
});

/** A small picture that the browser draws, so the upload has something real to shrink. */
export const drawPhoto = async (page: Page, name: string) => {
	const base64 = await page.evaluate(() => {
		const canvas = document.createElement("canvas");
		canvas.width = 2400;
		canvas.height = 1200;
		canvas.getContext("2d")?.fillRect(0, 0, 1200, 1200);
		return canvas.toDataURL("image/png").split(",")[1] ?? "";
	});
	return { name, mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
};
