import { type Locator, type Page, test } from "@playwright/test";

/** Shows a state to a reviewer. Does nothing without E2E_SCREENSHOTS=on, so tests keep the call. */
export async function screenshot(target: Page | Locator, name: string) {
	if (process.env.E2E_SCREENSHOTS !== "on") return;
	const path = test.info().outputPath(`${name}.png`);
	await target.screenshot({ path, animations: "disabled" });
	await test.info().attach(name, { path, contentType: "image/png" });
}
