import { defineConfig, devices } from "@playwright/test";

/**
 * The responsive suite (docs/DESIGN.md §6) runs against the built assets served by
 * `vite preview`, not against `pnpm dev`: `preview` is the only mode where the
 * static assets manager applies `public/_headers`, so a CSP or `base` regression
 * shows up here (design.md D8).
 *
 * Only Chromium: Firefox and WebKit would multiply the CI time without finding a
 * bug that the mobile-first rules describe (design.md D10).
 */
export const PREVIEW_PORT = 4173;
/** The demo build (add-demo-mode), served on its own port next to the app. */
export const DEMO_PORT = 4174;

const mobile = { ...devices["Pixel 5"], viewport: { width: 360, height: 780 } };
const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } };
const DEMO_SPEC = /demo\.spec\.ts$/;

export default defineConfig({
	testDir: "e2e",
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? "github" : "list",
	use: {
		baseURL: `http://localhost:${PREVIEW_PORT}`,
		locale: "es-ES",
		// Only when a test is retried, which only happens in CI: a flaky test then
		// leaves a trace (DOM, network, console) of the attempt that failed, and
		// the workflow uploads it.
		trace: "on-first-retry",
		timezoneId: "Europe/Madrid",
	},
	projects: [
		{
			name: "mobile",
			// A real device descriptor with the reference viewport of
			// docs/DESIGN.md §2 forced on top, so the project reports `isMobile`
			// and emulates touch instead of pretending to be a narrow desktop.
			use: mobile,
			testIgnore: DEMO_SPEC,
		},
		{ name: "desktop", use: desktop, testIgnore: DEMO_SPEC },
		// The demo build has no API to stub: it answers itself, and its suite
		// checks that nothing leaves the page.
		{
			name: "demo-mobile",
			use: { ...mobile, baseURL: `http://localhost:${DEMO_PORT}` },
			testMatch: DEMO_SPEC,
		},
		{
			name: "demo-desktop",
			use: { ...desktop, baseURL: `http://localhost:${DEMO_PORT}` },
			testMatch: DEMO_SPEC,
		},
	],
	webServer: [
		{
			command: `pnpm build && pnpm exec vite preview --port ${PREVIEW_PORT} --strictPort`,
			url: `http://localhost:${PREVIEW_PORT}`,
			reuseExistingServer: !process.env.CI,
			timeout: 180_000,
		},
		{
			command: `pnpm build:demo && pnpm exec vite preview --mode demo --outDir dist/demo --port ${DEMO_PORT} --strictPort`,
			url: `http://localhost:${DEMO_PORT}`,
			reuseExistingServer: !process.env.CI,
			timeout: 180_000,
		},
	],
});
