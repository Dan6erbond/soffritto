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
	// Node itself doesn't find "lucide-react/dynamic", which has no exports entry, nor the
	// files of "lexical-beautiful-mentions", which it imports without their endings.
	ssr: {
		noExternal: [
			"@convex-dev/better-auth",
			"lexical-beautiful-mentions",
			"lucide-react",
		],
	},
	plugins: [
		devtools(),
		convexDevEnv(),
		paraglideVitePlugin({
			project: "./project.inlang",
			outdir: "./src/paraglide",
			// The language someone picked, else the browser's, else English. The
			// address stays the same in every language.
			// Keep in sync with the "i18n" script in package.json.
			strategy: ["cookie", "preferredLanguage", "baseLocale"],
		}),
		nitro(),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
	],
});
