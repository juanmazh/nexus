// The guarantees of the demo build (add-demo-mode design.md D7):
//
//   pnpm build && pnpm build:demo && pnpm check:demo
//
// 1. `dist/demo` carries the API in memory (its marker is in some chunk), so
//    the public site never needs a backend.
// 2. The app in `dist/client` does NOT carry it: the demo's code and example
//    data must never ship to production.
// It exits with 1 when either fails.
import { readdir, readFile } from "node:fs/promises";

/** A string only `src/demo/` contains. */
const MARKER = "demo@nexus.example";

async function scriptsContaining(dir, needle) {
	const folder = new URL(`../${dir}/assets/`, import.meta.url);
	const files = (await readdir(folder)).filter((file) => file.endsWith(".js"));
	const hits = [];
	for (const file of files) {
		if ((await readFile(new URL(file, folder), "utf8")).includes(needle)) {
			hits.push(file);
		}
	}
	return hits;
}

const inDemo = await scriptsContaining("dist/demo", MARKER);
const inApp = await scriptsContaining("dist/client", MARKER);
let failed = false;

if (inDemo.length === 0) {
	console.error("dist/demo does not contain the demo's API in memory.");
	failed = true;
} else {
	console.log(`dist/demo: API in memory in ${inDemo.join(", ")}`);
}

if (inApp.length > 0) {
	console.error(`dist/client contains the demo: ${inApp.join(", ")}`);
	failed = true;
} else {
	console.log("dist/client: no trace of the demo");
}

process.exitCode = failed ? 1 : 0;
