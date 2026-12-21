import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The plugin creates a Vite environment for the Worker ("nexus") next to the
// SPA's client environment, so `pnpm dev` serves both from one origin.
//
// `--mode demo` (`pnpm build:demo`, add-demo-mode design.md D6) is the public
// demo: the same SPA, its API in memory inside the browser, so there is no
// Worker to build and the output is a plain static site in `dist/demo`.
export default defineConfig(({ mode }) => ({
	plugins: mode === "demo" ? [react(), tailwindcss()] : [react(), tailwindcss(), cloudflare()],
	...(mode === "demo" ? { build: { outDir: "dist/demo", emptyOutDir: true } } : {}),
	resolve: {
		// Declared once here: Vite applies them to both environments. The same
		// aliases are repeated in the tsconfig `paths` for the type checker and in
		// vitest.web.config.ts for the tests.
		alias: [
			{ find: /^@\//, replacement: `${fileURLToPath(new URL("./src", import.meta.url))}/` },
			{
				find: /^@shared\//,
				replacement: `${fileURLToPath(new URL("./shared", import.meta.url))}/`,
			},
		],
	},
}));
