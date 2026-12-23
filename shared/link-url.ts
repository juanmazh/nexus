/**
 * The rules of a quick link that need no schema library (add-quick-links):
 * which addresses are accepted, how one without a scheme is stored, what a
 * link without a title is called and how the list is grouped. Apart from
 * `shared/links.ts` on purpose: the capture bar lives in the initial load, and
 * importing zod there cost 26 kB of the 200 kB budget.
 */

export const LINK_URL_MAX = 2048;
export const LINK_TITLE_MAX = 80;
export const LINK_GROUP_MAX = 40;
/** A cap, not a page size: one person keeps a handful of links. */
export const LINK_LIST_LIMIT = 200;

export const INVALID_URL = "Escribe una dirección web, por ejemplo ejemplo.com.";
const ONLY_WEB = "Solo se pueden guardar direcciones web (http o https).";

/** `scheme:` at the start, as long as what follows is not a port (`localhost:3000`). */
const SCHEME = /^([a-z][a-z0-9+.-]*):(?!\d)/i;

export type UrlCheck = { ok: true; url: string } | { ok: false; message: string };

/**
 * `ejemplo.com` becomes `https://ejemplo.com`; `http` and `https` stay as they
 * are; any other scheme (`javascript:`, `data:`, `file:`) is refused, because a
 * link is opened with one tap and must never run anything.
 */
export function normalizeLinkUrl(input: string): UrlCheck {
	const trimmed = input.trim();
	if (trimmed === "" || /\s/.test(trimmed)) {
		return { ok: false, message: INVALID_URL };
	}
	const scheme = SCHEME.exec(trimmed)?.[1]?.toLowerCase();
	if (scheme !== undefined && scheme !== "http" && scheme !== "https") {
		return { ok: false, message: ONLY_WEB };
	}
	const candidate = scheme === undefined ? `https://${trimmed}` : trimmed;
	let parsed: URL;
	try {
		parsed = new URL(candidate);
	} catch {
		return { ok: false, message: INVALID_URL };
	}
	if (parsed.hostname === "" || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
		return { ok: false, message: INVALID_URL };
	}
	const url = parsed.href;
	if (url.length > LINK_URL_MAX) {
		return { ok: false, message: "Esa dirección es demasiado larga." };
	}
	return { ok: true, url };
}

/** The host without `www.`, which is how a link without a title is shown. */
export function linkDomain(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

/** The name of a link: its title, or its domain when it has none. */
export function linkLabel(link: { url: string; title: string | null }): string {
	return link.title ?? linkDomain(link.url);
}

/**
 * The links in groups for the list: each group where its first link is, in
 * the manual order, and the links without a group at the end.
 */
export function groupLinks<T extends { group: string | null }>(
	links: readonly T[],
): { group: string | null; links: T[] }[] {
	const groups = new Map<string, T[]>();
	const loose: T[] = [];
	for (const link of links) {
		if (link.group === null) {
			loose.push(link);
			continue;
		}
		const list = groups.get(link.group);
		if (list) {
			list.push(link);
		} else {
			groups.set(link.group, [link]);
		}
	}
	const result: { group: string | null; links: T[] }[] = [...groups].map(([group, list]) => ({
		group,
		links: list,
	}));
	if (loose.length > 0) {
		result.push({ group: null, links: loose });
	}
	return result;
}
