// Checks the initial-load budget of docs/DESIGN.md: at most 200 KB of gzipped
// JavaScript to paint the first screen (lazy-task-detail design.md D4).
//
//   pnpm build && pnpm check:bundle
//
// "Initial load" is what `dist/client/index.html` makes the browser fetch before
// anything renders: the entry script and every module it preloads. Lazy chunks
// (the sections, the task detail) are not counted. It exits with 1 above the
// budget, so the CI step fails.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

// Decimal kilobytes, the unit Vite prints and docs/PROGRESS.md has always used.
export const BUDGET_BYTES = 200_000;
const kB = (bytes) => (bytes / 1000).toFixed(1).padStart(7);

/** The JS files `index.html` loads up front, as paths relative to its folder. */
export function initialScripts(html) {
	const files = new Set();
	for (const tag of html.match(/<(script|link)\b[^>]*>/g) ?? []) {
		const isEntry = tag.startsWith("<script") && /\btype="module"/.test(tag);
		const isPreload = tag.startsWith("<link") && /\brel="modulepreload"/.test(tag);
		const url = tag.match(/\b(?:src|href)="([^"]+)"/)?.[1];
		if ((isEntry || isPreload) && url?.endsWith(".js")) {
			files.add(url.replace(/^\//, ""));
		}
	}
	return [...files];
}

async function main() {
	const root = new URL("../dist/client/", import.meta.url);
	const html = await readFile(new URL("index.html", root), "utf8").catch(() => {
		throw new Error("dist/client/index.html not found: run `pnpm build` first.");
	});

	const files = initialScripts(html);
	if (files.length === 0) {
		throw new Error("No entry script found in dist/client/index.html.");
	}

	let total = 0;
	for (const file of files) {
		const size = gzipSync(await readFile(new URL(file, root)), { level: 9 }).length;
		total += size;
		console.log(`${kB(size)} kB  ${file}`);
	}

	const verdict = total <= BUDGET_BYTES ? "within" : "OVER";
	console.log(`${kB(total)} kB  total, ${verdict} the budget of ${BUDGET_BYTES / 1000} kB (gzip)`);
	if (total > BUDGET_BYTES) {
		process.exitCode = 1;
	}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main();
}
