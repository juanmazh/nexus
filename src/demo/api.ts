import { dueDateToEpochMs, localDateTimeToEpochMs } from "@shared/dates";
import {
	createLinkSchema,
	LINK_LIST_LIMIT,
	reorderLinksSchema,
	updateLinkSchema,
} from "@shared/links";
import {
	createNoteSchema,
	NOTE_LIST_LIMIT,
	normalizeForSearch,
	noteExcerpt,
	noteSearchText,
	noteTitle,
	updateNoteSchema,
} from "@shared/notes";
import { nextOccurrence } from "@shared/recurrence";
import {
	createReminderSchema,
	MAX_PENDING_REMINDERS_PER_TASK,
	quietHoursSchema,
} from "@shared/reminders";
import { createTaskSchema, updateTaskSchema } from "@shared/tasks";
import type { z } from "zod";
import type { DemoReminder, DemoState, DemoTask } from "./store";

/**
 * The API of the demo, inside the browser (add-demo-mode design.md D2): the
 * endpoints the SPA calls, answered from `DemoState` with the same schemas of
 * `shared/` the Worker validates with and the same error shape, so a form
 * shows exactly the message the real API would have answered.
 *
 * It is a `fetch`: the RPC client gets it in place of the network
 * (`src/lib/api.ts`), and nothing else in the SPA knows it is a demo.
 */

export const DEMO_EMAIL = "demo@nexus.example";

export type DemoApiOptions = {
	state: DemoState;
	/** Called after every write, to persist the state. */
	onChange: (state: DemoState) => void;
	now?: () => number;
	tz: string;
	/** Makes loading states and optimistic updates visible, like a real network. */
	latencyMs?: number;
};

type Json = Record<string, unknown> | unknown[] | null;

function json(body: Json, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});
}

function error(status: number, code: string, message: string): Response {
	return json({ error: { code, message } }, status);
}

const noContent = () => new Response(null, { status: 204 });

/** The first message of a failed parse, as `validated()` answers in the Worker. */
function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> | Response {
	const result = schema.safeParse(value);
	if (!result.success) {
		return error(
			400,
			"validation_error",
			result.error.issues[0]?.message ?? "La petición no es válida.",
		);
	}
	return result.data;
}

async function readJson(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch {
		return undefined;
	}
}

const TASK_NOT_FOUND = () => error(404, "not_found", "Esta tarea ya no existe.");

export function createDemoFetch({
	state,
	onChange,
	now = Date.now,
	tz,
	latencyMs = 0,
}: DemoApiOptions): typeof fetch {
	/**
	 * What the cron does in production, at the moment of each request: a
	 * one-off reminder whose time has come is "sent", and a recurring one moves
	 * to its next occurrence. Nothing is sent anywhere.
	 */
	const fireDueReminders = (at: number) => {
		let changed = false;
		for (const reminder of state.reminders) {
			if (reminder.status !== "pending" || reminder.remind_at > at) {
				continue;
			}
			changed = true;
			if (reminder.repeat_every !== null && reminder.repeat_unit !== null) {
				reminder.remind_at = nextOccurrence({
					from: reminder.remind_at,
					every: reminder.repeat_every,
					unit: reminder.repeat_unit,
					now: at,
					tz,
					quiet: state.quiet,
				});
			} else {
				reminder.status = "sent";
				reminder.sent_at = at;
			}
		}
		return changed;
	};

	const nextReminderAt = (taskId: string) => {
		const pending = state.reminders
			.filter((r) => r.task_id === taskId && r.status === "pending")
			.map((r) => r.remind_at);
		return pending.length === 0 ? null : Math.min(...pending);
	};

	const listed = (task: DemoTask) => ({ ...task, next_reminder_at: nextReminderAt(task.id) });

	const findTask = (id: string) => state.tasks.find((task) => task.id === id);

	function sortedLinks() {
		return [...state.links]
			.sort((a, b) => a.position - b.position || a.created_at - b.created_at)
			.slice(0, LINK_LIST_LIMIT);
	}

	async function handle(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const path = url.pathname.replace(/\/+$/, "");
		const method = request.method.toUpperCase();
		const at = now();
		let wrote = fireDueReminders(at);
		const done = (response: Response) => {
			if (wrote) {
				onChange(state);
			}
			return response;
		};
		const write = () => {
			wrote = true;
		};

		if (path === "/api/health") {
			return done(json({ status: "ok" }));
		}
		if (path === "/api/me") {
			return done(json({ user: { email: DEMO_EMAIL } }));
		}
		if (path === "/api/telegram/test" && method === "POST") {
			return done(noContent());
		}

		if (path === "/api/settings/quiet-hours") {
			if (method === "PUT") {
				const body = parse(quietHoursSchema, await readJson(request));
				if (body instanceof Response) {
					return done(body);
				}
				state.quiet = body;
				write();
			}
			return done(json(state.quiet));
		}

		if (path === "/api/tasks") {
			if (method === "POST") {
				const body = parse(createTaskSchema, await readJson(request));
				if (body instanceof Response) {
					return done(body);
				}
				const task: DemoTask = {
					id: crypto.randomUUID(),
					title: body.title,
					notes: body.notes ?? null,
					status: "todo",
					priority: body.priority ?? "medium",
					due_at: body.due_date ? dueDateToEpochMs(body.due_date, tz) : null,
					completed_at: null,
					created_at: at,
					updated_at: at,
				};
				state.tasks.push(task);
				write();
				return done(json(task, 201));
			}
			const status = url.searchParams.get("status") === "done" ? "done" : "todo";
			const list = state.tasks.filter((task) => task.status === status);
			list.sort((a, b) =>
				status === "done"
					? (b.completed_at ?? 0) - (a.completed_at ?? 0)
					: Number(a.due_at === null) - Number(b.due_at === null) ||
						(a.due_at ?? 0) - (b.due_at ?? 0) ||
						a.created_at - b.created_at,
			);
			return done(json(list.map(listed)));
		}

		const taskReminders = path.match(/^\/api\/tasks\/([^/]+)\/reminders$/)?.[1];
		if (taskReminders !== undefined) {
			const task = findTask(taskReminders);
			if (!task) {
				return done(TASK_NOT_FOUND());
			}
			const pending = state.reminders.filter(
				(r) => r.task_id === task.id && r.status === "pending",
			);
			if (method === "POST") {
				const body = parse(createReminderSchema, await readJson(request));
				if (body instanceof Response) {
					return done(body);
				}
				const parsed = localDateTimeToEpochMs(body.remind_at, tz);
				if (!parsed.ok) {
					return done(
						parsed.reason === "invalid"
							? error(400, "validation_error", "Esa fecha u hora no existe en el calendario.")
							: error(400, "validation_error", "Esa hora no existe ese día por el cambio de hora."),
					);
				}
				if (parsed.ms <= at) {
					return done(error(400, "validation_error", "Esa hora ya ha pasado."));
				}
				if (task.status === "done") {
					return done(
						error(409, "task_completed", "La tarea ya está hecha: no se le pueden poner avisos."),
					);
				}
				if (pending.length >= MAX_PENDING_REMINDERS_PER_TASK) {
					return done(
						error(
							409,
							"too_many_reminders",
							"Esta tarea ya tiene 10 avisos pendientes, que es el máximo.",
						),
					);
				}
				const reminder: DemoReminder = {
					id: crypto.randomUUID(),
					task_id: task.id,
					remind_at: parsed.ms,
					channel: "telegram",
					status: "pending",
					attempts: 0,
					last_error: null,
					sent_at: null,
					created_at: at,
					repeat_every: body.repeat?.every ?? null,
					repeat_unit: body.repeat?.unit ?? null,
				};
				state.reminders.push(reminder);
				write();
				return done(json(reminder, 201));
			}
			return done(json([...pending].sort((a, b) => a.remind_at - b.remind_at)));
		}

		const reminderId = path.match(/^\/api\/reminders\/([^/]+)$/)?.[1];
		if (reminderId !== undefined && method === "DELETE") {
			const reminder = state.reminders.find((r) => r.id === reminderId);
			if (!reminder) {
				return done(error(404, "not_found", "Este aviso ya no existe."));
			}
			if (reminder.status !== "pending") {
				return done(
					error(409, "reminder_not_pending", "Este aviso ya se ha enviado o ha fallado."),
				);
			}
			reminder.status = "cancelled";
			write();
			return done(noContent());
		}

		const taskId = path.match(/^\/api\/tasks\/([^/]+)$/)?.[1];
		if (taskId !== undefined) {
			const index = state.tasks.findIndex((task) => task.id === taskId);
			const task = state.tasks[index];
			if (!task) {
				return done(TASK_NOT_FOUND());
			}
			if (method === "DELETE") {
				state.tasks.splice(index, 1);
				state.reminders = state.reminders.filter((r) => r.task_id !== task.id);
				write();
				return done(noContent());
			}
			const body = parse(updateTaskSchema, await readJson(request));
			if (body instanceof Response) {
				return done(body);
			}
			const { status, due_date, ...fields } = body;
			const updated: DemoTask = {
				...task,
				...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)),
				...(due_date === undefined
					? {}
					: { due_at: due_date === null ? null : dueDateToEpochMs(due_date, tz) }),
				updated_at: at,
			};
			if (status !== undefined && status !== task.status) {
				updated.status = status;
				updated.completed_at = status === "done" ? at : null;
				if (status === "done") {
					for (const reminder of state.reminders) {
						if (reminder.task_id === task.id && reminder.status === "pending") {
							reminder.status = "cancelled";
						}
					}
				}
			}
			state.tasks[index] = updated;
			write();
			return done(json(updated));
		}

		if (path === "/api/notes") {
			if (method === "POST") {
				const body = parse(createNoteSchema, await readJson(request));
				if (body instanceof Response) {
					return done(body);
				}
				const note = {
					id: crypto.randomUUID(),
					title: noteTitle(body.content),
					content: body.content,
					pinned: false,
					created_at: at,
					updated_at: at,
				};
				state.notes.push(note);
				write();
				return done(json(note, 201));
			}
			const query = normalizeForSearch(url.searchParams.get("q") ?? "");
			const list = state.notes
				.filter((note) => noteSearchText(note.content).includes(query))
				.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at - a.updated_at)
				.slice(0, NOTE_LIST_LIMIT)
				.map((note) => ({
					id: note.id,
					title: note.title,
					excerpt: noteExcerpt(note.content),
					pinned: note.pinned,
					updated_at: note.updated_at,
				}));
			return done(json(list));
		}

		const noteId = path.match(/^\/api\/notes\/([^/]+)$/)?.[1];
		if (noteId !== undefined) {
			const index = state.notes.findIndex((note) => note.id === noteId);
			const note = state.notes[index];
			if (!note) {
				return done(error(404, "not_found", "Esta nota ya no existe."));
			}
			if (method === "DELETE") {
				state.notes.splice(index, 1);
				write();
				return done(noContent());
			}
			if (method === "PATCH") {
				const body = parse(updateNoteSchema, await readJson(request));
				if (body instanceof Response) {
					return done(body);
				}
				if (body.content !== undefined) {
					note.content = body.content;
					note.title = noteTitle(body.content);
					note.updated_at = at;
				}
				if (body.pinned !== undefined) {
					note.pinned = body.pinned;
				}
				write();
			}
			return done(json(note));
		}

		if (path === "/api/links") {
			if (method === "POST") {
				const body = parse(createLinkSchema, await readJson(request));
				if (body instanceof Response) {
					return done(body);
				}
				const position = Math.max(-1, ...state.links.map((item) => item.position)) + 1;
				const link = {
					id: crypto.randomUUID(),
					url: body.url,
					title: body.title ?? null,
					group: body.group ?? null,
					position,
					created_at: at,
					updated_at: at,
				};
				state.links.push(link);
				write();
				return done(json(link, 201));
			}
			return done(json(sortedLinks()));
		}

		if (path === "/api/links/order") {
			const body = parse(reorderLinksSchema, await readJson(request));
			if (body instanceof Response) {
				return done(body);
			}
			const known = new Set(state.links.map((item) => item.id));
			if (body.ids.length !== known.size || body.ids.some((id) => !known.has(id))) {
				return done(
					error(
						400,
						"validation_error",
						"El orden no coincide con los enlaces guardados. Recarga e inténtalo de nuevo.",
					),
				);
			}
			body.ids.forEach((id, position) => {
				const link = state.links.find((item) => item.id === id);
				if (link) {
					link.position = position;
				}
			});
			write();
			return done(json(sortedLinks()));
		}

		const linkId = path.match(/^\/api\/links\/([^/]+)$/)?.[1];
		if (linkId !== undefined) {
			const index = state.links.findIndex((item) => item.id === linkId);
			const link = state.links[index];
			if (!link) {
				return done(error(404, "not_found", "Este enlace ya no existe."));
			}
			if (method === "DELETE") {
				state.links.splice(index, 1);
				write();
				return done(noContent());
			}
			const body = parse(updateLinkSchema, await readJson(request));
			if (body instanceof Response) {
				return done(body);
			}
			if (body.url !== undefined) {
				link.url = body.url;
			}
			if (body.title !== undefined) {
				link.title = body.title;
			}
			if (body.group !== undefined) {
				link.group = body.group;
			}
			link.updated_at = at;
			write();
			return done(json(link));
		}

		return done(error(404, "not_found", "Esa ruta no existe."));
	}

	return async (input, init) => {
		const request = new Request(
			input instanceof Request ? input : new URL(String(input), "http://demo.local"),
			init,
		);
		if (latencyMs > 0) {
			await new Promise((resolve) => setTimeout(resolve, latencyMs));
		}
		return handle(request);
	};
}
