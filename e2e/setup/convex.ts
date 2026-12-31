import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GenericContainer, Wait } from "testcontainers";
import { getFreePort, run } from "./run";

// Pinned, so that a new image cannot change the tests' outcome unnoticed. Its tags are commits, not versions.
const image =
	"ghcr.io/convex/convex-backend@sha256:3556a7d15dfd037b0c82c2dba3f4d7103eb800a1d11de4112a5460f336f8a06b";

/** What this machine is called inside the container. */
export const hostName = "host.docker.internal";

/** Starts an empty Convex in a container, on free ports. */
export async function startConvex() {
	const cloudPort = await getFreePort();
	const container = await new GenericContainer(image)
		.withEnvironment({
			INSTANCE_NAME: "e2e",
			INSTANCE_SECRET: randomBytes(32).toString("hex"),
			// Convex calls these itself to check sign-in tokens, so they are the
			// ports inside the container, not the ones the tests use.
			// Except this one, where browsers upload and load files.
			CONVEX_CLOUD_ORIGIN: `http://127.0.0.1:${cloudPort}`,
			CONVEX_SITE_ORIGIN: "http://127.0.0.1:3211",
			DISABLE_BEACON: "true",
		})
		.withExposedPorts({ container: 3210, host: cloudPort }, 3211)
		// So that functions can call a server that runs next to the tests.
		.withExtraHosts([{ host: hostName, ipAddress: "host-gateway" }])
		.withWaitStrategy(Wait.forHttp("/version", 3210))
		.start();

	const origin = (port: number) =>
		`http://${container.getHost()}:${container.getMappedPort(port)}`;

	return {
		url: origin(3210),
		siteUrl: origin(3211),
		stop: () => container.stop(),
		/** Sets the functions' environment variables, then deploys the functions. */
		async deploy(variables: Record<string, string>) {
			const { output, exitCode } = await container.exec([
				"./generate_admin_key.sh",
			]);
			const adminKey = output.trim().split("\n").at(-1);
			if (exitCode !== 0 || !adminKey) {
				throw new Error(`Could not create a Convex admin key:\n${output}`);
			}

			const response = await fetch(
				`${origin(3210)}/api/v1/update_environment_variables`,
				{
					method: "POST",
					headers: {
						Authorization: `Convex ${adminKey}`,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						changes: Object.entries(variables).map(([name, value]) => ({
							name,
							value,
						})),
					}),
				},
			);
			if (!response.ok) {
				throw new Error(
					`Could not set environment variables in Convex: ${await response.text()}`,
				);
			}

			// The CLI takes the target from a file, so that it ignores .env.local.
			const folder = await mkdtemp(join(tmpdir(), "convex-e2e-"));
			const target = join(folder, "target.env");
			try {
				await writeFile(
					target,
					`CONVEX_SELF_HOSTED_URL=${origin(3210)}\nCONVEX_SELF_HOSTED_ADMIN_KEY=${adminKey}\n`,
				);
				await run(
					`npx convex deploy --env-file "${target}" --typecheck disable --codegen disable`,
				);
			} finally {
				await rm(folder, { recursive: true, force: true });
			}
		},
	};
}
