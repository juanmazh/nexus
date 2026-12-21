import { APP_TIMEZONE } from "@/lib/datetime";
import { createDemoFetch } from "./api";
import { seedState } from "./seed";
import { clearState, loadState, saveState } from "./store";

/**
 * The entry point of the demo build (add-demo-mode design.md D1): the `fetch`
 * the RPC client uses instead of the network. Only `src/lib/api.ts` imports it,
 * and only when `import.meta.env.MODE === "demo"`, so the normal build never
 * contains any of `src/demo/`.
 */

/** Enough to see skeletons and optimistic rows, short enough not to annoy. */
const DEMO_LATENCY_MS = 150;

export function createDemoClientFetch(): typeof fetch {
	const state = loadState() ?? seedState(Date.now(), APP_TIMEZONE);
	saveState(state);
	return createDemoFetch({
		state,
		onChange: saveState,
		tz: APP_TIMEZONE,
		latencyMs: DEMO_LATENCY_MS,
	});
}

/** "Reiniciar demo": back to the example data. */
export function resetDemo(): void {
	clearState();
	window.location.reload();
}
