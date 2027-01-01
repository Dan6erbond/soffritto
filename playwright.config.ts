import { defineConfig, devices } from "@playwright/test";

const ci = Boolean(process.env.CI);
const ciShard = ci && process.env.E2E_CI_SHARD === "1";
const edgeOnArm =
	process.platform === "win32" && process.arch === "arm64"
		? "msedge"
		: undefined;
const slowMo = Number(process.env.E2E_SLOWMO) || undefined;

export default defineConfig({
	testDir: "e2e",
	outputDir: "e2e/.output/results",
	globalSetup: "./e2e/setup/global-setup.ts",
	globalTimeout: 15 * 60_000,
	timeout: slowMo ? 90_000 : 30_000,
	// Every test makes its own user, so tests in different files can share one Convex.
	workers: ciShard ? 1 : 2,
	forbidOnly: ci,
	retries: ci ? 1 : 0,
	reporter: ciShard
		? [
				["./e2e/setup/shard-order.ts"],
				["list"],
				["blob", { outputDir: "e2e/.output/blob-report" }],
				[
					"@flakiness/playwright",
					{
						disableUpload: true,
						outputFolder: "e2e/.output/shard-timing-source",
						shardBalancing: { timingsFile: "e2e/timings.json" },
					},
				],
			]
		: [
				["list"],
				["html", { open: "never", outputFolder: "e2e/.output/report" }],
			],
	use: {
		// Set by the global setup, which starts the app on a free port.
		baseURL: process.env.E2E_BASE_URL,
		// Playwright only has an emulated Chromium for Windows on ARM, so use the installed Edge there.
		channel: process.env.E2E_BROWSER_CHANNEL || edgeOnArm,
		trace: "retain-on-failure",
		video: process.env.E2E_VIDEO === "on" ? "on" : "off",
		launchOptions: { slowMo },
		locale: "en-US",
	},
	projects: [
		{
			name: "setup",
			testMatch: "*.setup.ts",
			use: devices["Desktop Chrome"],
			// A second try would find the account of the first.
			retries: 0,
		},
		{
			name: "chromium",
			use: devices["Desktop Chrome"],
			testIgnore: "foods.spec.ts",
			dependencies: ["setup"],
		},
		{
			// With one CI worker, the order here keeps foods last without making
			// Chromium a dependency that Playwright would run in full on the shard.
			name: "foods",
			testMatch: "foods.spec.ts",
			use: devices["Desktop Chrome"],
			dependencies: ciShard ? ["setup"] : ["chromium"],
		},
	],
});
