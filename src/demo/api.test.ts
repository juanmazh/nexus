import { describe, expect, it } from "vitest";
import { summarizeToday } from "@/features/today/summary";
import { createDemoFetch, DEMO_EMAIL } from "./api";
import { seedState } from "./seed";
import type { DemoState } from "./store";

/**
 * The demo answers what the Worker answers (add-demo-mode design.md D2): the
 * same status codes, the same error shape and the same messages from the
 * schemas of `shared/`, for every endpoint the SPA calls.
 */

const TZ = "Europe/Madrid";
// Wednesday 7 October 2026, 18:00 in Madrid.
const NOW = Date.UTC(2026, 9, 7, 16, 0);
const HOUR = 60 * 60 * 1000;

function setup(state: DemoState = { tasks: [], reminders: [], notes: [], links: [], quiet: null }) {
	let clock = NOW;
	let writes = 0;
	const fetch = createDemoFetch({
		state,
		tz: TZ,
		now: () => clock,
		onChange: () => {
			writes++;
		},
	});
	const call = async (method: string, path: string, body?: unknown) => {
		const response = await fetch(`http://demo.local${path}`, {
			method,
			headers: { "content-type": "application/json" },
			body: body === undefined ? undefined : JSON.stringify(body),
		});
		const text = await response.text();
		return { status: response.status, body: text === "" ? null : JSON.parse(text) };
	};
	return {
		state,
		call,
		writes: () => writes,
		advance: (ms: number) => {
			clock += ms;
		},
	};
}

describe("demo API", () => {
	it("answers who is inside with the demo address", async () => {
		const { call } = setup();
		expect(await call("GET", "/api/me")).toEqual({
			status: 200,
			body: { user: { email: DEMO_EMAIL } },
		});
	});

	it("creates, lists, completes and deletes a task like the Worker", async () => {
		const { call, state, writes } = setup();

		const created = await call("POST", "/api/tasks", {
			title: "Comprar pan",
			due_date: "2026-10-07",
		});
		expect(created.status).toBe(201);
		expect(created.body).toMatchObject({
			title: "Comprar pan",
			status: "todo",
			priority: "medium",
		});
		// 00:00 of the 7th in Madrid (UTC+2 in October).
		expect(created.body.due_at).toBe(Date.UTC(2026, 9, 6, 22, 0));

		const list = await call("GET", "/api/tasks?status=todo");
		expect(list.body).toHaveLength(1);
		expect(list.body[0].next_reminder_at).toBeNull();

		const completed = await call("PATCH", `/api/tasks/${created.body.id}`, { status: "done" });
		expect(completed.body).toMatchObject({ status: "done", completed_at: NOW });
		expect((await call("GET", "/api/tasks?status=done")).body).toHaveLength(1);

		expect((await call("DELETE", `/api/tasks/${created.body.id}`)).status).toBe(204);
		expect(state.tasks).toEqual([]);
		expect(writes()).toBe(3);
	});

	it("rejects invalid input with the message of the shared schema", async () => {
		const { call, writes } = setup();

		const blank = await call("POST", "/api/tasks", { title: "   " });

		expect(blank.status).toBe(400);
		expect(blank.body.error.code).toBe("validation_error");
		expect(blank.body.error.message).toMatch(/título/i);
		expect(writes()).toBe(0);
	});

	it("answers 404 with the project's error shape", async () => {
		const { call } = setup();
		const missing = await call("PATCH", `/api/tasks/${crypto.randomUUID()}`, { title: "x" });
		expect(missing).toEqual({
			status: 404,
			body: { error: { code: "not_found", message: "Esta tarea ya no existe." } },
		});
	});

	it("orders pending tasks by date, undated last", async () => {
		const { call } = setup();
		await call("POST", "/api/tasks", { title: "Sin fecha" });
		await call("POST", "/api/tasks", { title: "Luego", due_date: "2026-10-20" });
		await call("POST", "/api/tasks", { title: "Antes", due_date: "2026-10-08" });

		const titles = (await call("GET", "/api/tasks?status=todo")).body.map(
			(t: { title: string }) => t.title,
		);
		expect(titles).toEqual(["Antes", "Luego", "Sin fecha"]);
	});

	it("validates reminders like the Worker and cancels them when the task is done", async () => {
		const { call } = setup();
		const task = (await call("POST", "/api/tasks", { title: "Llamar" })).body;
		const path = `/api/tasks/${task.id}/reminders`;

		expect((await call("POST", path, { remind_at: "2026-10-07T17:00" })).body.error.message).toBe(
			"Esa hora ya ha pasado.",
		);
		const created = await call("POST", path, { remind_at: "2026-10-07T20:00" });
		expect(created.status).toBe(201);
		expect(created.body.remind_at).toBe(NOW + 2 * HOUR);
		expect((await call("GET", "/api/tasks?status=todo")).body[0].next_reminder_at).toBe(
			NOW + 2 * HOUR,
		);

		await call("PATCH", `/api/tasks/${task.id}`, { status: "done" });
		expect((await call("GET", path)).body).toEqual([]);
		expect((await call("POST", path, { remind_at: "2026-10-07T21:00" })).status).toBe(409);
	});

	it("sends a due one-off reminder and moves a recurring one to its next time", async () => {
		const { call, advance } = setup();
		const task = (await call("POST", "/api/tasks", { title: "Regar" })).body;
		const path = `/api/tasks/${task.id}/reminders`;
		await call("POST", path, { remind_at: "2026-10-07T19:00" });
		await call("POST", path, { remind_at: "2026-10-07T19:00", repeat: { every: 1, unit: "days" } });

		advance(2 * HOUR);
		const pending = (await call("GET", path)).body;

		expect(pending).toHaveLength(1);
		expect(pending[0].repeat_unit).toBe("days");
		expect(pending[0].remind_at).toBe(NOW + 25 * HOUR);
	});

	it("creates, searches without accents, pins, edits and deletes notes", async () => {
		const { call } = setup();
		const created = await call("POST", "/api/notes", { content: "Canción de cumpleaños\nletra" });
		expect(created.body).toMatchObject({ title: "Canción de cumpleaños", pinned: false });
		await call("POST", "/api/notes", { content: "Otra cosa" });

		const found = (await call("GET", "/api/notes?q=cancion")).body;
		expect(found.map((n: { title: string }) => n.title)).toEqual(["Canción de cumpleaños"]);

		await call("PATCH", `/api/notes/${created.body.id}`, { pinned: true });
		const edited = await call("PATCH", `/api/notes/${created.body.id}`, {
			content: "Nuevo título\n",
		});
		expect(edited.body).toMatchObject({ title: "Nuevo título", pinned: true });
		expect((await call("GET", "/api/notes")).body[0].id).toBe(created.body.id);

		expect((await call("DELETE", `/api/notes/${created.body.id}`)).status).toBe(204);
		expect((await call("GET", `/api/notes/${created.body.id}`)).status).toBe(404);
	});

	it("stores the quiet hours and validates them", async () => {
		const { call } = setup();
		expect(
			(await call("PUT", "/api/settings/quiet-hours", { start: "22:00", end: "07:00" })).body,
		).toEqual({
			start: "22:00",
			end: "07:00",
		});
		expect(
			(await call("PUT", "/api/settings/quiet-hours", { start: "22:00", end: "22:00" })).status,
		).toBe(400);
		expect((await call("GET", "/api/settings/quiet-hours")).body).toEqual({
			start: "22:00",
			end: "07:00",
		});
	});

	it("accepts the Telegram test without sending anything", async () => {
		const { call } = setup();
		expect((await call("POST", "/api/telegram/test")).status).toBe(204);
	});
});

describe("demo seed", () => {
	it("fills the four blocks of Hoy", async () => {
		const { call } = setup(seedState(NOW, TZ));
		const tasks = (await call("GET", "/api/tasks?status=todo")).body;
		const notes = (await call("GET", "/api/notes")).body;

		const summary = summarizeToday(tasks, notes, NOW, TZ);

		expect(summary.overdue.length).toBeGreaterThan(0);
		expect(summary.today.length).toBeGreaterThan(0);
		expect(summary.reminders.length).toBeGreaterThan(0);
		expect(summary.pinned.length).toBeGreaterThan(0);
	});

	it("keeps links like the Worker: normalized, refused outside the web, reordered whole", async () => {
		const { call } = setup();

		const a = await call("POST", "/api/links", { url: "a.example" });
		const b = await call("POST", "/api/links", { url: "https://b.example", group: "Trabajo" });
		expect(a).toMatchObject({ status: 201, body: { url: "https://a.example/", position: 0 } });
		expect(b.body).toMatchObject({ position: 1, group: "Trabajo" });

		expect(await call("POST", "/api/links", { url: "javascript:alert(1)" })).toEqual({
			status: 400,
			body: {
				error: {
					code: "validation_error",
					message: "Solo se pueden guardar direcciones web (http o https).",
				},
			},
		});

		const ordered = await call("PUT", "/api/links/order", { ids: [b.body.id, a.body.id] });
		expect(ordered.body.map((link: { id: string }) => link.id)).toEqual([b.body.id, a.body.id]);
		expect((await call("PUT", "/api/links/order", { ids: [a.body.id] })).status).toBe(400);

		expect(await call("PATCH", `/api/links/${a.body.id}`, { title: "A" })).toMatchObject({
			status: 200,
			body: { title: "A" },
		});
		expect((await call("DELETE", `/api/links/${a.body.id}`)).status).toBe(204);
		expect((await call("GET", "/api/links")).body).toHaveLength(1);
	});

	it("seeds a few links", () => {
		expect(seedState(NOW, TZ).links.length).toBeGreaterThan(0);
	});
});
