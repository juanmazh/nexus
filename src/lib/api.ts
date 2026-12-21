import { hc } from "hono/client";
// `AppType` is a type, so this import is erased at build time: the SPA bundle
// never includes the Worker code. Deriving the client's routes from the real
// route chain is what makes a contract change fail the front typecheck (ADR-007).
import type { AppType } from "../../worker/app";

/**
 * In the demo build the requests never reach the network: an API in memory
 * answers them inside the browser (add-demo-mode design.md D1).
 *
 * A dynamic `import()` and not a static one: the mode is a literal at build
 * time, so in the normal build this whole function is dead code and Rollup
 * drops it together with `src/demo/`. A static import would keep the demo's
 * modules (and the schemas they evaluate) in the initial load.
 */
function demoFetch(): typeof fetch {
	let pending: Promise<typeof fetch> | null = null;
	return (input, init) => {
		pending ??= import("@/demo").then((demo) => demo.createDemoClientFetch());
		return pending.then((run) => run(input, init));
	};
}

// `import.meta.env.MODE` written here and not through `IS_DEMO`: the literal has
// to be in this module for Rollup to prune the branch before it splits chunks.
export const client = hc<AppType>(
	"/",
	import.meta.env.MODE === "demo" ? { fetch: demoFetch() } : undefined,
);
