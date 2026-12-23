import { describe, expect, it } from "vitest";
import {
	createLinkSchema,
	groupLinks,
	linkDomain,
	linkLabel,
	normalizeLinkUrl,
	reorderLinksSchema,
	updateLinkSchema,
} from "./links";

describe("normalizeLinkUrl", () => {
	it("adds https to an address without a scheme", () => {
		expect(normalizeLinkUrl("ejemplo.com")).toEqual({ ok: true, url: "https://ejemplo.com/" });
		expect(normalizeLinkUrl("  ejemplo.com/panel?x=1 ")).toEqual({
			ok: true,
			url: "https://ejemplo.com/panel?x=1",
		});
	});

	it("keeps http and https", () => {
		expect(normalizeLinkUrl("http://intranet.local/")).toEqual({
			ok: true,
			url: "http://intranet.local/",
		});
		expect(normalizeLinkUrl("HTTPS://Ejemplo.com")).toEqual({
			ok: true,
			url: "https://ejemplo.com/",
		});
	});

	it("reads a host with a port as a host, not as a scheme", () => {
		expect(normalizeLinkUrl("localhost:3000")).toEqual({
			ok: true,
			url: "https://localhost:3000/",
		});
	});

	it.each([
		"javascript:alert(1)",
		"JavaScript:alert(1)",
		"data:text/html,<script>alert(1)</script>",
		"file:///etc/passwd",
		"ftp://ejemplo.com",
		"mailto:alguien@ejemplo.com",
	])("refuses %s", (input) => {
		expect(normalizeLinkUrl(input)).toEqual({
			ok: false,
			message: "Solo se pueden guardar direcciones web (http o https).",
		});
	});

	it.each(["", "   ", "dos palabras", "https://"])("refuses %j as not an address", (input) => {
		expect(normalizeLinkUrl(input).ok).toBe(false);
	});

	it("refuses an address that is too long", () => {
		expect(normalizeLinkUrl(`ejemplo.com/${"a".repeat(2100)}`)).toEqual({
			ok: false,
			message: "Esa dirección es demasiado larga.",
		});
	});
});

describe("labels", () => {
	it("uses the domain without www when there is no title", () => {
		expect(linkDomain("https://www.ejemplo.com/panel")).toBe("ejemplo.com");
		expect(linkLabel({ url: "https://www.ejemplo.com/", title: null })).toBe("ejemplo.com");
		expect(linkLabel({ url: "https://www.ejemplo.com/", title: "Panel" })).toBe("Panel");
	});
});

describe("schemas", () => {
	it("normalizes the url and turns blank title and group into null", () => {
		expect(createLinkSchema.parse({ url: "ejemplo.com", title: "  ", group: "" })).toEqual({
			url: "https://ejemplo.com/",
			title: null,
			group: null,
		});
		expect(
			createLinkSchema.parse({ url: "ejemplo.com", title: " Panel ", group: "Trabajo" }),
		).toEqual({ url: "https://ejemplo.com/", title: "Panel", group: "Trabajo" });
	});

	it("says why a url is refused", () => {
		const result = createLinkSchema.safeParse({ url: "javascript:alert(1)" });
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).toBe(
			"Solo se pueden guardar direcciones web (http o https).",
		);
	});

	it("needs something to change and no unknown fields", () => {
		expect(updateLinkSchema.safeParse({}).success).toBe(false);
		expect(updateLinkSchema.safeParse({ title: null }).success).toBe(true);
		expect(updateLinkSchema.safeParse({ position: 3 }).success).toBe(false);
	});

	it("refuses an order with a repeated id", () => {
		const id = crypto.randomUUID();
		expect(reorderLinksSchema.safeParse({ ids: [id, id] }).success).toBe(false);
		expect(reorderLinksSchema.safeParse({ ids: [id] }).success).toBe(true);
	});
});

describe("groupLinks", () => {
	it("keeps each group where its first link is and leaves the loose ones last", () => {
		const links = [
			{ id: "a", group: null },
			{ id: "b", group: "Trabajo" },
			{ id: "c", group: "Casa" },
			{ id: "d", group: "Trabajo" },
		];
		expect(groupLinks(links)).toEqual([
			{ group: "Trabajo", links: [links[1], links[3]] },
			{ group: "Casa", links: [links[2]] },
			{ group: null, links: [links[0]] },
		]);
	});

	it("returns nothing for no links", () => {
		expect(groupLinks([])).toEqual([]);
	});
});
