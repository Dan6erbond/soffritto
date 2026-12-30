import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { convexSiteUrl } from "./vite/convex-site-url";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [
		devtools(),
		convexSiteUrl(),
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
