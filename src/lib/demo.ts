/**
 * Whether this is the public demo build (`pnpm build:demo`, add-demo-mode).
 * Vite replaces `import.meta.env.MODE` with a literal, so every branch on this
 * constant disappears from the normal build together with what it imports.
 */
export const IS_DEMO = import.meta.env.MODE === "demo";

/** Where the banner of the demo points. */
export const REPO_URL = "https://github.com/juanmazh/nexus";
