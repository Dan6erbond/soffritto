import type { Page } from "@playwright/test";
import { api } from "#convex/api";
import {
	askInChat,
	convexAs,
	createInvite,
	expect,
	messageBox,
	test,
} from "./fixtures";
import { drawPhoto } from "./photos";
import { screenshot } from "./screenshot";

/** An answer takes its time, above all when other tests run at once. */
const expectSoon = expect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 60_000 });

const sidebar = (page: Page) =>
	page.getByRole("list", { name: "Recent chats" });

test("a chat streams for everyone in the workspace, and survives a reload", async ({
	page,
	other,
	workspace,
	user,
	chat,
}) => {
	await other.page.goto(await createInvite(page, workspace));
	await other.page.getByRole("button", { name: "Join" }).click();
	await expect(
		other.page.getByRole("heading", { name: /^Hello/ }),
	).toBeVisible();

	await page.goto(chat);
	await askInChat(page, "Count to 40");
	await expect(page).toHaveURL(/\/chat\/\w+$/);
	await expect(page.getByText("Step 2", { exact: true })).toBeVisible();
	await expect(page.getByText("Step 40", { exact: true })).toBeHidden();

	await other.page.goto(page.url());
	await expect(other.page.getByText("Step 2", { exact: true })).toBeAttached();
	await expect(other.page.getByText(user.username).first()).toBeVisible();
	await page.reload();
	await expectSoon(page.getByRole("button", { name: "Stop" })).toBeVisible();

	for (const reader of [page, other.page]) {
		await expectSoon(
			reader.getByText("Step 40", { exact: true }),
		).toBeVisible();
		await expectSoon(reader.getByText("Step 40", { exact: true })).toHaveCount(
			1,
		);
		await expectSoon(reader.getByRole("button", { name: "Stop" })).toBeHidden();
	}

	// Someone else goes on in the same chat.
	await askInChat(other.page, "How do I toast bread?");
	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	await expect(page.getByText(other.username)).toBeVisible();
	// Each question and each answer says when it was sent.
	await expectSoon(page.getByRole("main").getByRole("time")).toHaveCount(4);

	// The AI has named it, in every place that shows its title.
	await expectSoon(sidebar(page).getByRole("link")).toHaveText([
		"Counting steps",
	]);
	await expect(
		page.getByRole("heading", { name: "Counting steps" }),
	).toBeVisible();
	await expectSoon(page).toHaveTitle(/^Counting steps/);
});

test("an answer can be stopped and continued, and tried again if it failed", async ({
	page,
	chat,
}) => {
	await page.goto(chat);
	await askInChat(page, "Never stop");
	await expectSoon(page.getByText(/on and on on and on/)).toBeVisible();
	await page.getByRole("button", { name: "Stop" }).click();
	await expect(page.getByText("The answer was stopped.")).toBeVisible();
	await expectSoon(page.getByText(/on and on on and on/)).toBeVisible();
	await page.getByRole("button", { name: "Continue" }).click();
	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	await expect(page.getByText("The answer was stopped.")).toBeHidden();

	await askInChat(page, "Break off");
	await expectSoon(
		page.getByRole("button", { name: "Try again" }),
	).toBeVisible();
	await expect(page.getByText("Break off", { exact: true })).toHaveCount(1);
});

for (const [device, viewport] of Object.entries({
	desktop: { width: 1280, height: 720 },
	phone: { width: 390, height: 700 },
})) {
	test(`the message box never covers the last message on a ${device}`, async ({
		page,
		chat,
	}) => {
		await page.setViewportSize(viewport);
		await page.goto(chat);
		await askInChat(page, "Count to 40");
		const last = page.getByText("Step 40", { exact: true });
		await expectSoon(last).toBeVisible();
		await expectSoon(page.getByRole("button", { name: "Stop" })).toBeHidden();
		await expectAbove(page);

		await messageBox(page).click();
		for (let line = 1; line <= 12; line++) {
			await page.keyboard.type(`Line ${line}`);
			await page.keyboard.press("Shift+Enter");
		}
		await expectAbove(page);
		const { height } = (await messageBox(page).boundingBox()) ?? { height: 0 };
		expect(height).toBeLessThan(8 * 24 + 20);
	});
}

async function expectAbove(page: Page) {
	await expect(async () => {
		const last = await page
			.getByRole("button", { name: "Copy answer" })
			.last()
			.boundingBox();
		const input = await messageBox(page).boundingBox();
		expect(last && input && last.y + last.height).toBeLessThanOrEqual(
			input?.y ?? 0,
		);
	}).toPass({ timeout: 10_000 });
}

test("whoever reads further up isn't pulled down by the answer", async ({
	page,
	chat,
}) => {
	await page.goto(chat);
	await askInChat(page, "Count to 40");
	const first = page.getByText("Step 1", { exact: true });
	await expectSoon(page.getByText("Step 25", { exact: true })).toBeVisible();
	await expect(first).not.toBeInViewport();
	await page.getByText("Step 20", { exact: true }).hover();
	await page.mouse.wheel(0, -2000);
	await expect(first).toBeInViewport();
	await expectSoon(page.getByRole("button", { name: "Stop" })).toBeHidden();
	await expect(first).toBeInViewport();
	await page.getByRole("button", { name: "Scroll to the end" }).click();
	await expectSoon(page.getByText("Step 40", { exact: true })).toBeInViewport();
});

test("without a model, the chat says how to turn it on", async ({
	page,
	workspace,
}) => {
	await page.goto(`${workspace.path}/chat`);
	await page.getByRole("link", { name: "Open the AI settings" }).click();
	await expect(page).toHaveURL(`${workspace.path}/settings/ai`);
});

test("the AI adds an ingredient, and undo removes it", async ({
	page,
	workspace,
	chat,
}) => {
	await page.goto(chat);
	await askInChat(page, "Add saffron");
	const badge = page.getByRole("main").getByRole("link", { name: "Saffron" });
	await expectSoon(badge).toBeVisible();
	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	// The card stays when the answer is saved, and after a reload.
	await page.reload();
	await expectSoon(badge).toHaveAttribute(
		"href",
		new RegExp(`^${workspace.path}/ingredients/`),
	);
	await page.getByRole("button", { name: "Undo" }).click();
	await expectSoon(page.getByText("Undone").first()).toBeVisible();
	await expect(badge).toBeHidden();
	await page.goto(`${workspace.path}/ingredients`);
	await expect(page.getByText("No ingredients yet")).toBeVisible();
});

test("the AI creates a recipe with markdown and links back to the chat", async ({
	page,
	workspace,
	chat,
}) => {
	await page.goto(chat);
	await askInChat(page, "Create leek soup");
	const badge = page.getByRole("main").getByRole("link", { name: "Leek Soup" });
	await expectSoon(badge).toBeVisible();
	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	await badge.click();
	await expect(page).toHaveURL(new RegExp(`${workspace.path}/recipes/`));
	await expect(page.getByRole("heading", { name: "Leek Soup" })).toBeVisible();
	await expect(page.getByText("Example Kitchen")).toBeVisible();
	await expect(page.locator("strong", { hasText: "warm" })).toBeVisible();
	const chatBadge = page
		.getByRole("main")
		.getByRole("link", { name: "Counting steps" })
		.first();
	await expectSoon(chatBadge).toBeVisible();
	await expect(chatBadge).toHaveAttribute(
		"href",
		new RegExp(`^${workspace.path}/chat/`),
	);
});

test("the AI asks before it archives, also after a reload", async ({
	page,
	chat,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	const id = await convex.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Leek" },
		category: "produce",
	});
	await page.goto(chat);
	await askInChat(page, `Archive ${id}`);
	const question = page.getByRole("region", {
		name: "Should the AI do this?",
	});
	await expectSoon(question.getByRole("link", { name: "Leek" })).toBeVisible();
	await screenshot(page, "approval");
	await page.reload();
	await question.getByRole("button", { name: "Yes, do it" }).click();
	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	await expect(question).toBeHidden();
	await expectSoon(page.getByRole("button", { name: "Undo" })).toBeVisible();
});

test("a question has choices to tap, and a suggestion is taken with Tab", async ({
	page,
	chat,
}) => {
	await page.goto(chat);
	await askInChat(page, "Which leek");
	const choice = page.getByRole("button", { name: "The green one" });
	await expectSoon(choice).toBeEnabled();
	await screenshot(page, "question");
	await choice.click();
	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	await expect(choice).toBeDisabled();

	await askInChat(page, "Suggest something");
	await expectSoon(page.getByText("How long?")).toBeVisible();
	await screenshot(page, "suggestion");
	await messageBox(page).press("Tab");
	await expect(messageBox(page)).toHaveText("How long?");
	// Without a suggestion, Tab moves on.
	await messageBox(page).press("Tab");
	await expect(messageBox(page)).not.toBeFocused();
});

test("a message mentions an ingredient, which opens from the chat", async ({
	page,
	chat,
}) => {
	const convex = await convexAs(page);
	const [{ _id: workspaceId }] = await convex.query(api.workspaces.list, {});
	await convex.mutation(api.ingredients.create, {
		workspaceId,
		name: { en: "Garlic" },
		category: "produce",
	});
	await page.goto(chat);
	const box = messageBox(page);
	await expect(async () => {
		await box.fill("");
		await box.pressSequentially("What goes with @gar");
		await expect(page.getByRole("menuitem", { name: "Garlic" })).toBeVisible({
			timeout: 3000,
		});
	}).toPass();
	// Enter picks from the menu first, and sends only when that's closed.
	await box.press("Enter");
	await expect(box).toHaveText(/What goes with\s+Garlic/);
	await expect(page).toHaveURL(chat);
	await box.press("Enter");

	await expectSoon(page.getByText("Toast it with butter.")).toBeVisible();
	const badge = page.getByRole("main").getByRole("link", { name: "Garlic" });
	await badge.click();
	await expect(page.getByRole("dialog", { name: "Garlic" })).toBeVisible();
});

test("the AI sees a photo, and gets only the name of a file it can't read", async ({
	page,
	chat,
}) => {
	await page.goto(chat);
	const files = page.getByRole("list", { name: "Files" });
	const dataTransfer = await page.evaluateHandle(() => {
		const data = new DataTransfer();
		data.items.add(
			new File(["%PDF-1.4"], "bill.pdf", { type: "application/pdf" }),
		);
		return data;
	});
	const heading = page.getByRole("heading", { name: "What are we cooking?" });
	await expect(async () => {
		await heading.dispatchEvent("dragover", { dataTransfer });
		await expect(messageBox(page)).toBeVisible();
		await heading.dispatchEvent("drop", { dataTransfer });
		await expect(files.getByText("bill.pdf")).toBeVisible({ timeout: 3000 });
	}).toPass();
	const warning = page.getByText("This model can't read these files");
	await expect(warning).toBeVisible();
	await page.getByRole("button", { name: "Remove bill.pdf" }).first().click();
	await expect(warning).toBeHidden();

	await page
		.locator("input[type=file]")
		.setInputFiles(await drawPhoto(page, "pot.png"));
	await expect(files.getByText("pot.png")).toBeVisible();
	await messageBox(page).fill("What do you see?");
	const send = page.getByRole("button", { name: "Send" });
	await expect(send).toBeEnabled();
	await send.click();
	await expectSoon(page.getByText("I see a pot.")).toBeVisible();
	await expect(page.getByRole("img", { name: "pot.png" })).toBeVisible();
});
