import { clickToOpen, createInvite, expect, test } from "./fixtures";
import { aiKey } from "./setup/ai-server";

const address = () => process.env.E2E_AI_URL ?? "";

test("an owner connects a provider, picks its models and removes it", async ({
	page,
	workspace,
}) => {
	const path = `${workspace.path}/settings/ai`;
	await page.goto(`${workspace.path}/settings`);
	await page.getByRole("link", { name: "AI", exact: true }).click();
	const drawer = page.getByRole("dialog");
	await clickToOpen(
		page.getByRole("link", { name: "Add provider" }),
		page.getByRole("dialog", { name: "Add provider" }),
	);
	await drawer.getByRole("link", { name: "OpenAI-compatible" }).click();

	// A wrong key keeps what was typed.
	await drawer.getByLabel("Address").fill(address());
	await drawer.getByLabel("API key").fill("sk-wrong");
	await drawer.getByRole("button", { name: "Continue" }).click();
	await expect(
		page.getByText("The provider doesn't accept this key."),
	).toBeVisible();
	await drawer.getByLabel("API key").fill(aiKey);
	await drawer.getByRole("button", { name: "Continue" }).click();

	// What the provider reports is filled in, and the rest is asked for.
	await drawer.getByLabel("Name").fill("Herb server");
	const picker = drawer.getByRole("combobox", { name: "Add a model" });
	for (const name of ["basil-small", "basil-large", "whisper-1"]) {
		await picker.fill(name);
		await page.getByRole("option", { name }).click();
	}
	const small = drawer.getByRole("group", { name: "basil-small" });
	const large = drawer.getByRole("group", { name: "basil-large" });
	const dictation = drawer.getByRole("group", { name: "whisper-1" });
	await expect(small.getByLabel("Context window")).toHaveValue("32000");
	await expect(
		dictation.getByRole("button", { name: "Dictation" }),
	).toHaveAttribute("aria-pressed", "true");
	await expect(dictation.getByLabel("Context window")).toBeHidden();
	await drawer.getByRole("button", { name: "Save" }).click();
	await expect(large.getByLabel("Context window")).toBeFocused();
	await expect(large).toContainText("Enter how many tokens");
	await large.getByLabel("Context window").fill("128,000");
	await drawer.getByRole("button", { name: "Save" }).click();

	await expect(page).toHaveURL(path);
	const line = page.getByRole("list", { name: "Providers" });
	await expect(line).toContainText("Herb server");
	await expect(line).toContainText("•••• 1234");
	await expect(line).toContainText("Connected");

	const chat = page.getByRole("combobox", { name: "Chat" });
	await expect(chat).toContainText("Automatic (basil-small)");
	await chat.click();
	await page.getByRole("option", { name: "basil-large" }).click();
	await expect(
		page.getByRole("combobox", { name: "Recipe import" }),
	).toContainText("Automatic (basil-large)");

	// The default goes away with its model.
	await page.getByRole("link", { name: "Herb server" }).click();
	await large.getByRole("button", { name: "Remove basil-large" }).click();
	await drawer.getByRole("button", { name: "Save" }).click();
	await expect(drawer).toBeHidden();
	await expect(chat).toContainText("Automatic (basil-small)");
	await page.reload();
	await expect(chat).toContainText("Automatic (basil-small)");

	await clickToOpen(page.getByRole("link", { name: "Herb server" }), drawer);
	const question = page.getByRole("alertdialog");
	await clickToOpen(
		drawer.getByRole("button", { name: "Remove", exact: true }),
		question,
	);
	await question.getByRole("button", { name: "Remove" }).click();
	await expect(page.getByText("No provider yet")).toBeVisible();
	await expect(page).toHaveURL(path);
});

test("a server without a list takes typed names, and gets its list later", async ({
	page,
	workspace,
}) => {
	await page.goto(`${workspace.path}/settings/ai/add?type=openaiCompatible`);
	const drawer = page.getByRole("dialog");
	const save = drawer.getByRole("button", { name: "Save" });
	await drawer.getByLabel("Address").fill(`${address()}/none`);
	await drawer.getByLabel("API key").fill(aiKey);
	await drawer.getByRole("button", { name: "Continue" }).click();
	await expect(drawer).toContainText("The provider gave no list of models.");
	await save.click();
	await expect(drawer).toContainText("Add at least one model.");
	await drawer
		.getByRole("combobox", { name: "Add a model" })
		.fill("basil-secret");
	await page.getByRole("option", { name: "Use “basil-secret”" }).click();
	await drawer.getByLabel("Context window").fill("8000");
	await save.click();
	await expect(drawer).toBeHidden();
	await expect(page.getByText("Not verified")).toBeVisible();

	await page.getByRole("link", { name: "OpenAI-compatible" }).click();
	await drawer.getByRole("button", { name: "Change address or key" }).click();
	await drawer.getByLabel("Address").fill(address());
	await drawer.getByLabel("API key").fill(aiKey);
	await save.first().click();
	await expect(drawer.getByText("Connected")).toBeVisible();
	await expect(drawer.getByText("gave no list")).toBeHidden();
});

test("a member can't open the AI settings", async ({
	page,
	other,
	workspace,
}) => {
	await other.page.goto(await createInvite(page, workspace));
	await clickToOpen(
		other.page.getByRole("button", { name: "Join" }),
		other.page.getByRole("heading", { name: /^Hello/ }),
	);
	await other.page.goto(`${workspace.path}/settings/ai`);
	await expect(other.page).toHaveURL(`${workspace.path}/settings`);
	await expect(
		other.page.getByRole("link", { name: "AI", exact: true }),
	).toBeHidden();
});
