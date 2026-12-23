import { env } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { createDb } from "../db/client";
import { links } from "../db/schema";
import { apiRequest, setUpAccessKeys, signAccessToken, testEnv, testGetKey } from "../test-support";

/** The HTTP contract of the quick links (add-quick-links). */

const { app } = createApp({ getKey: testGetKey });
const db = createDb(env);
let token: string;

async function call(path: string, init: RequestInit & { session?: boolean } = {}) {
	const { session = true, ...rest } = init;
	return app.fetch(
		apiRequest(path, {
			...rest,
			...(session ? { token } : {}),
			headers: rest.body ? { "Content-Type": "application/json" } : undefined,
		}),
		{ ...testEnv(), DB: env.DB },
	);
}

const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

type LinkBody = {
	id: string;
	url: string;
	title: string | null;
	group: string | null;
	position: number;
};

async function newLink(body: Record<string, unknown>): Promise<LinkBody> {
	return (await call("/api/links", json("POST", body))).json();
}

async function list(): Promise<LinkBody[]> {
	return (await call("/api/links")).json();
}

beforeAll(async () => {
	await setUpAccessKeys();
	token = await signAccessToken();
});

beforeEach(async () => {
	await db.delete(links);
});

describe("/api/links", () => {
	it("creates a link at the end with the url normalized", async () => {
		await newLink({ url: "https://primero.example" });
		const res = await call("/api/links", json("POST", { url: "ejemplo.com/panel", title: " " }));

		expect(res.status).toBe(201);
		expect(await res.json()).toMatchObject({
			url: "https://ejemplo.com/panel",
			title: null,
			group: null,
			position: 1,
		});
	});

	it.each([
		[{ url: "javascript:alert(1)" }, "Solo se pueden guardar direcciones web (http o https)."],
		[{ url: "data:text/html,hola" }, "Solo se pueden guardar direcciones web (http o https)."],
		[{}, "Escribe una dirección web, por ejemplo ejemplo.com."],
	])("answers 400 with the project's shape for %j", async (body, message) => {
		const res = await call("/api/links", json("POST", body));

		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({ error: { code: "validation_error", message } });
		expect(await list()).toEqual([]);
	});

	it("rejects a position sent from outside", async () => {
		expect((await call("/api/links", json("POST", { url: "a.com", position: 0 }))).status).toBe(
			400,
		);
	});

	it("lists in manual order", async () => {
		const a = await newLink({ url: "a.com" });
		const b = await newLink({ url: "b.com" });

		expect((await list()).map((link) => link.id)).toEqual([a.id, b.id]);
	});

	it("edits url, title and group, and clears the title with null", async () => {
		const link = await newLink({ url: "a.com", title: "A" });

		const res = await call(
			`/api/links/${link.id}`,
			json("PATCH", { url: "http://b.com", group: "Trabajo", title: null }),
		);

		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ url: "http://b.com/", group: "Trabajo", title: null });
	});

	it("refuses an edit to a scheme that is not the web", async () => {
		const link = await newLink({ url: "a.com" });

		const res = await call(`/api/links/${link.id}`, json("PATCH", { url: "javascript:alert(1)" }));

		expect(res.status).toBe(400);
		expect((await list())[0]?.url).toBe("https://a.com/");
	});

	it("deletes, and answers 404 for a link that does not exist", async () => {
		const link = await newLink({ url: "a.com" });

		expect((await call(`/api/links/${link.id}`, { method: "DELETE" })).status).toBe(204);
		expect((await call(`/api/links/${link.id}`, { method: "DELETE" })).status).toBe(404);
		expect(
			(await call(`/api/links/${crypto.randomUUID()}`, json("PATCH", { title: "x" }))).status,
		).toBe(404);
	});

	it("reorders the whole list and answers it in the new order", async () => {
		const a = await newLink({ url: "a.com" });
		const b = await newLink({ url: "b.com" });
		const c = await newLink({ url: "c.com" });

		const res = await call("/api/links/order", json("PUT", { ids: [c.id, a.id, b.id] }));

		expect(res.status).toBe(200);
		const ordered = (await res.json()) as LinkBody[];
		expect(ordered.map((link) => [link.id, link.position])).toEqual([
			[c.id, 0],
			[a.id, 1],
			[b.id, 2],
		]);
		expect((await list()).map((link) => link.id)).toEqual([c.id, a.id, b.id]);
	});

	it("refuses an order that misses a link or names one that does not exist", async () => {
		const a = await newLink({ url: "a.com" });
		const b = await newLink({ url: "b.com" });

		for (const ids of [[b.id], [b.id, a.id, crypto.randomUUID()], [b.id, crypto.randomUUID()]]) {
			const res = await call("/api/links/order", json("PUT", { ids }));
			expect(res.status).toBe(400);
		}
		expect((await list()).map((link) => link.id)).toEqual([a.id, b.id]);
	});

	it("answers 405 with Allow for methods a path does not take", async () => {
		const list = await call("/api/links", { method: "DELETE" });
		const order = await call("/api/links/order", { method: "GET" });
		const one = await call(`/api/links/${crypto.randomUUID()}`, { method: "GET" });

		expect([list.status, order.status, one.status]).toEqual([405, 405, 405]);
		expect(list.headers.get("Allow")).toBe("GET, POST");
		expect(order.headers.get("Allow")).toBe("PUT");
		expect(one.headers.get("Allow")).toBe("PATCH, DELETE");
	});

	it("needs a session", async () => {
		expect((await call("/api/links", { session: false })).status).toBe(401);
	});
});
