// Builds the app and deploys the Convex functions, to the Convex that the
// environment names (CONVEX_DEPLOY_KEY, the CONVEX_SELF_HOSTED_ variables, or
// Vercel's Convex integration).
//
//   --reset-on-schema-mismatch  If the stored data doesn't fit the new schema,
//                               DELETE ALL DATA in that Convex and deploy again.
//                               Without it, the deployment fails instead.
//
// Then it runs the migrations of convex/migrations.ts that haven't run there yet.
// It also sets what the functions need in Convex: SITE_URL and TRUSTED_ORIGINS, and
// the secrets of new-secrets.mjs that aren't there yet.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env, execPath } from "node:process";
import { parseArgs } from "node:util";
import { newSecrets } from "./new-secrets.mjs";

const { values: flags } = parseArgs({
	options: { "reset-on-schema-mismatch": { type: "boolean", default: false } },
});

// Vercel's Convex integration sets both a key and CONVEX_DEPLOY_CONFIG, which makes
// the CLI ask Vercel for a short-lived key instead. Vercel answers "not found" to
// that, so use the key that's there. A real one has a "|" in it.
const childEnv = { ...env };
if (env.CONVEX_DEPLOY_KEY?.includes("|")) delete childEnv.CONVEX_DEPLOY_CONFIG;

// Every branch has its own Convex, so for a preview each command has to name the
// branch.
const preview =
	env.VERCEL_ENV === "preview"
		? ["--preview-name", env.VERCEL_GIT_COMMIT_REF ?? ""]
		: [];

/** Runs the Convex CLI without a shell, since a branch name is one of the arguments. */
function convex(args, { input = "", showOutput = true } = {}) {
	return new Promise((resolve, reject) => {
		const child = spawn(
			execPath,
			["node_modules/convex/bin/main.js", ...args, ...preview],
			{ stdio: "pipe", env: childEnv },
		);
		let output = "";
		for (const [from, to] of [
			[child.stdout, process.stdout],
			[child.stderr, process.stderr],
		]) {
			from.setEncoding("utf8").on("data", (text) => {
				output += text;
				if (showOutput) to.write(text);
			});
		}
		child.on("error", reject);
		child.on("close", (code) => resolve({ ok: code === 0, output }));
		child.stdin.end(input);
	});
}

async function mustRun(args, options) {
	const result = await convex(args, options);
	if (!result.ok) {
		if (options?.showOutput === false) console.error(result.output);
		throw new Error(`"convex ${args.join(" ")}" failed.`);
	}
	return result;
}

async function deleteAllData() {
	const folder = await mkdtemp(join(tmpdir(), "convex-reset-"));
	try {
		// The end record of a ZIP file, which on its own is an empty ZIP file.
		const emptyZip = Buffer.alloc(22);
		emptyZip.write("PK\x05\x06", "latin1");
		const file = join(folder, "empty.zip");
		await writeFile(file, emptyZip);
		await mustRun(["import", "--replace-all", "--yes", file]);
	} finally {
		await rm(folder, { recursive: true });
	}
}

async function deploy() {
	const { ok, output } = await convex(["deploy", "--cmd", "npm run build"]);
	if (ok) return;
	if (
		!flags["reset-on-schema-mismatch"] ||
		!output.includes("Schema validation failed")
	) {
		throw new Error("The deployment failed.");
	}
	console.log("The stored data doesn't fit the new schema. Deleting all data.");
	await deleteAllData();
	// The app is built already.
	await mustRun(["deploy"]);
}

/** Vercel gives every deployment its own address, next to the one that stays. */
function addresses() {
	const vercelHost =
		env.VERCEL_ENV === "production"
			? env.VERCEL_PROJECT_PRODUCTION_URL
			: env.VERCEL_BRANCH_URL;
	const siteUrl = env.SITE_URL || (vercelHost && `https://${vercelHost}`);
	if (!siteUrl) {
		throw new Error(
			"Set SITE_URL to the address of the app. On Vercel, turn on access to System Environment Variables instead.",
		);
	}
	return {
		SITE_URL: siteUrl,
		...(env.VERCEL_URL && { TRUSTED_ORIGINS: `https://${env.VERCEL_URL}` }),
	};
}

async function setVariables(variables) {
	const { output } = await mustRun(["env", "list"], { showOutput: false });
	const missing = Object.entries(newSecrets()).filter(
		([name]) => !new RegExp(`^${name}\\b`, "m").test(output),
	);
	const lines = [...Object.entries(variables), ...missing].map(
		([name, value]) => `${name}=${value}`,
	);
	await mustRun(["env", "set", "--force"], { input: lines.join("\n") });
}

try {
	const variables = addresses();
	await deploy();
	await setVariables(variables);
	await mustRun(["run", "migrations:runAll"]);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
