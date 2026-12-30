import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { convexDevEnv } from "./vite/convex-dev-env.ts";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	// The local Convex writes its database here all the time.
	server: { watch: { ignored: ["**/.convex/**"] } },
	ssr: { noExternal: ["@convex-dev/better-auth"] },
	plugins: [
		devtools(),
		convexDevEnv(),
		paraglideVitePlugin({
			project: "./project.inlang",
			outdir: "./src/paraglide",
			// Keep in sync with the "i18n" script in package.json.
			strategy: ["url", "baseLocale"],
		}),
		nitro(),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
	],
});
