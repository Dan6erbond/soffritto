import { spawn } from "node:child_process";
import { createServer } from "node:net";

/** Runs a command to its end. Its output only shows up in the error if it fails. */
export function run(command: string, env: Record<string, string> = {}) {
	return new Promise<void>((resolve, reject) => {
		// Through a shell, because npx is a .cmd file on Windows.
		const child = spawn(command, {
			shell: true,
			env: { ...process.env, ...env },
		});
		let output = "";
		const collect = (chunk: Buffer) => {
			output += chunk;
		};
		child.stdout.on("data", collect);
		child.stderr.on("data", collect);
		child.on("error", reject);
		child.on("close", (code) => {
			if (code === 0) resolve();
			else reject(new Error(`\`${command}\` failed (${code}):\n${output}`));
		});
	});
}

export function getFreePort() {
	return new Promise<number>((resolve, reject) => {
		const server = createServer();
		server.on("error", reject);
		server.listen(0, () => {
			const address = server.address();
			server.close(() => {
				if (address && typeof address === "object") resolve(address.port);
				else reject(new Error("Could not find a free port"));
			});
		});
	});
}
