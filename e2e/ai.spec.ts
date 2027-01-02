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
	// The whole list is in the page, and typing filters it.
	await expect(drawer.getByRole("option")).toHaveCount(3);
	await picker.fill("small basil");
	await expect(
		drawer.getByRole("option", { name: "basil-small" }),
	).toBeVisible();
	await expect(drawer.getByRole("option", { name: "whisper-1" })).toBeHidden();
	for (const name of ["basil-small", "basil-large", "whisper-1"]) {
		await picker.fill(name);
		await page.getByRole("option", { name }).click();
	}
	const small = drawer.getByRole("group", { name: "basil-small" });
	const large = drawer.getByRole("group", { name: "basil-large" });
	const dictation = drawer.getByRole("group", { name: "whisper-1" });
	await expect(small.getByLabel("Context window")).toHaveValue("32000");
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

	// Everything is off until it gets a model.
	const chat = page.getByRole("button", { name: "Chat", exact: true });
	const importer = page.getByRole("button", { name: "Recipe import" });
	const several = (name: string) =>
		page.getByRole("menuitemcheckbox", { name });
	const one = (name: string) => page.getByRole("menuitemradio", { name });
	await expect(chat).toContainText("Off");
	await expect(importer).toContainText("Off");

	// Chat and recipe import take several; the others take one.
	await clickToOpen(chat, several("basil-large"));
	await expect(page.getByRole("menu")).toContainText("Herb server");
	await expect(several("whisper-1")).toBeHidden();
	await several("basil-large").click();
	await several("basil-small").click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu")).toBeHidden();
	await expect(chat).toHaveText("basil-large, basil-small");
	await clickToOpen(importer, several("basil-large"));
	await several("basil-large").click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu")).toBeHidden();
	await expect(importer).toHaveText("basil-large");
	const suggestions = page.getByRole("button", { name: "Suggestions" });
	await clickToOpen(suggestions, one("basil-large"));
	await one("basil-large").click();
	await expect(suggestions).toHaveText("basil-large");

	// A model that goes away is gone from its features, too.
	await page.getByRole("link", { name: "Herb server" }).click();
	await large.getByRole("button", { name: "Remove basil-large" }).click();
	await drawer.getByRole("button", { name: "Save" }).click();
	await expect(drawer).toBeHidden();
	await expect(chat).toHaveText("basil-small");
	await expect(importer).toContainText("Off");
	await page.reload();
	await expect(chat).toHaveText("basil-small");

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
