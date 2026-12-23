import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import { createLinkSchema, reorderLinksSchema, updateLinkSchema } from "../shared/links";
import { normalizeForSearch, noteExcerpt, noteSearchText, noteTitle } from "../shared/notes";

/**
 * Shared fixtures for the responsive suite (docs/DESIGN.md §6).
 *
 * The API is stubbed instead of authenticated: in CI there is no Cloudflare
 * Access application in front of the Worker and no `ACCESS_AUD`, so the suite
 * intercepts every request under `/api` with `page.route` and answers with
 * fixtures. That keeps `.dev.vars` untouched (AGENTS.md §6.1) and lets the shell
 * be tested on a fresh machine.
 */

/** Fictional, so no real personal data is versioned (AGENTS.md §6.5). */
export const SESSION_EMAIL = "owner@nexus.test";

const TACTILE_MIN_PX = 44;

/** Browsers report fractional boxes, so a strict `>= 44` fails intermittently. */
const TACTILE_TOLERANCE_PX = 0.5;

/** The row the API returns. Kept loose on purpose: the stub is not the contract. */
export type StubTask = {
	id: string;
	title: string;
	notes: string | null;
	status: "todo" | "done";
	priority: "low" | "medium" | "high";
	due_at: number | null;
	completed_at: number | null;
	created_at: number;
	updated_at: number;
};

/** A fictional task, so the fixtures carry no real personal data (AGENTS.md §6.5). */
export function stubTask(overrides: Partial<StubTask> = {}): StubTask {
	const now = Date.now();
	return {
		id: crypto.randomUUID(),
		title: "Tarea de ejemplo",
		notes: null,
		status: "todo",
		priority: "medium",
		due_at: null,
		completed_at: null,
		created_at: now,
		updated_at: now,
		...overrides,
	};
}

export type StubReminder = {
	id: string;
	task_id: string;
	remind_at: number;
	channel: "telegram";
	status: "pending" | "sent" | "failed" | "cancelled";
	attempts: number;
	last_error: string | null;
	sent_at: number | null;
	created_at: number;
	repeat_every: number | null;
	repeat_unit: "hours" | "days" | null;
};

export function stubReminder(
	taskId: string,
	remindAt: number,
	overrides: Partial<StubReminder> = {},
): StubReminder {
	return {
		id: crypto.randomUUID(),
		task_id: taskId,
		remind_at: remindAt,
		channel: "telegram",
		status: "pending",
		attempts: 0,
		last_error: null,
		sent_at: null,
		created_at: Date.now(),
		repeat_every: null,
		repeat_unit: null,
		...overrides,
	};
}

/** Milliseconds Madrid is ahead of UTC at `ms` (3.600.000 in winter, 7.200.000 in summer). */
function madridOffset(ms: number): number {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat("en-US", {
			timeZone: "Europe/Madrid",
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
		})
			.formatToParts(ms)
			.map((part) => [part.type, part.value]),
	);
	const wall = Date.UTC(
		Number(parts.year),
		Number(parts.month) - 1,
		Number(parts.day),
		Number(parts.hour),
		Number(parts.minute),
	);
	return wall - Math.floor(ms / 60_000) * 60_000;
}

/** `YYYY-MM-DDTHH:mm` of Madrid → epoch ms, good enough for a stub (no DST edge cases). */
function madridLocalToMs(value: string): number {
	const asUtc = new Date(`${value}:00Z`).getTime();
	return asUtc - madridOffset(asUtc);
}

/** `YYYY-MM-DD` → 00:00 of that day in Madrid, close enough for a stub. */
function dueDateToMs(date: string | null | undefined): number | null {
	return date ? new Date(`${date}T00:00:00+02:00`).getTime() : null;
}

/**
 * Stubs every request under `/api`. `/api/tasks` is backed by an in-memory array
 * per test (design.md D15): a task created by a step must still be there in the
 * next one, or the suite would be testing the mock and not the app. The array is
 * returned so a test can seed it or look at it.
 */
export type StubQuietHours = { start: string; end: string } | null;

export type StubNote = {
	id: string;
	content: string;
	pinned: boolean;
	created_at: number;
	updated_at: number;
};

export function stubNote(content: string, overrides: Partial<StubNote> = {}): StubNote {
	const now = Date.now();
	return {
		id: crypto.randomUUID(),
		content,
		pinned: false,
		created_at: now,
		updated_at: now,
		...overrides,
	};
}

/** The note as the API answers it: the title is derived like the Worker does. */
function noteResponse(note: StubNote) {
	return { ...note, title: noteTitle(note.content) };
}

export type StubLink = {
	id: string;
	url: string;
	title: string | null;
	group: string | null;
	position: number;
	created_at: number;
	updated_at: number;
};

export function stubLink(url: string, overrides: Partial<StubLink> = {}): StubLink {
	const now = Date.now();
	return {
		id: crypto.randomUUID(),
		url,
		title: null,
		group: null,
		position: 0,
		created_at: now,
		updated_at: now,
		...overrides,
	};
}

export type StubState = {
	links: StubLink[];
	tasks: StubTask[];
	reminders: StubReminder[];
	/** Boxed so a test can read what the page saved: `api.settings.quiet`. */
	settings: { quiet: StubQuietHours };
	notes: StubNote[];
};

export async function stubApi(
	page: Page,
	state: StubState = {
		tasks: [],
		reminders: [],
		settings: { quiet: { start: "23:00", end: "08:00" } },
		notes: [],
		links: [],
	},
): Promise<StubState> {
	const { tasks, reminders } = state;
	const nextReminderAt = (taskId: string) => {
		const pending = reminders
			.filter((reminder) => reminder.task_id === taskId && reminder.status === "pending")
			.map((reminder) => reminder.remind_at);
		return pending.length === 0 ? null : Math.min(...pending);
	};

	await page.route("**/api/**", async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		const { pathname } = url;
		const json = (status: number, body?: unknown) =>
			route.fulfill({
				status,
				contentType: "application/json",
				body: body === undefined ? "" : JSON.stringify(body),
			});
		const notFound = () =>
			json(404, { error: { code: "not_found", message: "Esta tarea ya no existe." } });

		if (pathname.endsWith("/api/me")) {
			return json(200, { user: { email: SESSION_EMAIL } });
		}

		if (pathname.endsWith("/api/tasks")) {
			if (request.method() === "POST") {
				const body = request.postDataJSON() as { title: string };
				const task = stubTask({ title: body.title.trim() });
				tasks.push(task);
				return json(201, task);
			}
			const status = url.searchParams.get("status") ?? "todo";
			return json(
				200,
				tasks
					.filter((task) => task.status === status)
					.map((task) => ({ ...task, next_reminder_at: nextReminderAt(task.id) })),
			);
		}

		if (pathname.endsWith("/api/telegram/test")) {
			return route.fulfill({ status: 204 });
		}

		if (pathname.endsWith("/api/notes")) {
			const { notes } = state;
			if (request.method() === "POST") {
				const note = stubNote((request.postDataJSON() as { content: string }).content);
				notes.push(note);
				return json(201, noteResponse(note));
			}
			const query = normalizeForSearch(url.searchParams.get("q") ?? "");
			return json(
				200,
				notes
					.filter((note) => noteSearchText(note.content).includes(query))
					.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at - a.updated_at)
					.map((note) => ({
						id: note.id,
						title: noteTitle(note.content),
						excerpt: noteExcerpt(note.content),
						pinned: note.pinned,
						updated_at: note.updated_at,
					})),
			);
		}

		const noteId = pathname.match(/\/api\/notes\/([^/]+)$/)?.[1];
		if (noteId !== undefined) {
			const { notes } = state;
			const index = notes.findIndex((note) => note.id === noteId);
			const note = notes[index];
			if (note === undefined) {
				return json(404, { error: { code: "not_found", message: "Esta nota ya no existe." } });
			}
			if (request.method() === "DELETE") {
				notes.splice(index, 1);
				return route.fulfill({ status: 204 });
			}
			if (request.method() === "PATCH") {
				const patch = request.postDataJSON() as { content?: string; pinned?: boolean };
				if (patch.content !== undefined) {
					note.content = patch.content;
					note.updated_at = Date.now();
				}
				if (patch.pinned !== undefined) {
					note.pinned = patch.pinned;
				}
			}
			return json(200, noteResponse(note));
		}

		// The same schemas as the Worker, so a refused address is refused here too.
		const { links } = state;
		const sortedLinks = () => [...links].sort((a, b) => a.position - b.position);
		const invalid = (message: string) =>
			json(400, { error: { code: "validation_error", message } });
		if (pathname.endsWith("/api/links")) {
			if (request.method() === "POST") {
				const parsed = createLinkSchema.safeParse(request.postDataJSON());
				if (!parsed.success) {
					return invalid(parsed.error.issues[0]?.message ?? "");
				}
				const link = stubLink(parsed.data.url, {
					title: parsed.data.title ?? null,
					group: parsed.data.group ?? null,
					position: Math.max(-1, ...links.map((item) => item.position)) + 1,
				});
				links.push(link);
				return json(201, link);
			}
			return json(200, sortedLinks());
		}
		if (pathname.endsWith("/api/links/order")) {
			const parsed = reorderLinksSchema.safeParse(request.postDataJSON());
			if (!parsed.success || parsed.data.ids.length !== links.length) {
				return invalid("El orden no coincide con los enlaces guardados.");
			}
			parsed.data.ids.forEach((linkId, position) => {
				const link = links.find((item) => item.id === linkId);
				if (link) {
					link.position = position;
				}
			});
			return json(200, sortedLinks());
		}
		const linkId = pathname.match(/\/api\/links\/([^/]+)$/)?.[1];
		if (linkId !== undefined) {
			const index = links.findIndex((item) => item.id === linkId);
			const link = links[index];
			if (link === undefined) {
				return json(404, { error: { code: "not_found", message: "Este enlace ya no existe." } });
			}
			if (request.method() === "DELETE") {
				links.splice(index, 1);
				return route.fulfill({ status: 204 });
			}
			const parsed = updateLinkSchema.safeParse(request.postDataJSON());
			if (!parsed.success) {
				return invalid(parsed.error.issues[0]?.message ?? "");
			}
			Object.assign(
				link,
				Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined)),
			);
			return json(200, link);
		}

		if (pathname.endsWith("/api/settings/quiet-hours")) {
			if (request.method() === "PUT") {
				state.settings.quiet = request.postDataJSON() as StubQuietHours;
			}
			return json(200, state.settings.quiet);
		}

		const reminderTaskId = pathname.match(/\/api\/tasks\/([^/]+)\/reminders$/)?.[1];
		if (reminderTaskId !== undefined) {
			if (!tasks.some((task) => task.id === reminderTaskId)) {
				return notFound();
			}
			if (request.method() === "POST") {
				const body = request.postDataJSON() as {
					remind_at: string;
					repeat?: { every: number; unit: "hours" | "days" };
				};
				const reminder = stubReminder(reminderTaskId, madridLocalToMs(body.remind_at), {
					repeat_every: body.repeat?.every ?? null,
					repeat_unit: body.repeat?.unit ?? null,
				});
				reminders.push(reminder);
				return json(201, reminder);
			}
			return json(
				200,
				reminders
					.filter(
						(reminder) => reminder.task_id === reminderTaskId && reminder.status === "pending",
					)
					.sort((a, b) => a.remind_at - b.remind_at),
			);
		}

		const reminderId = pathname.match(/\/api\/reminders\/([^/]+)$/)?.[1];
		if (reminderId !== undefined) {
			const reminder = reminders.find((item) => item.id === reminderId);
			if (reminder === undefined) {
				return json(404, { error: { code: "not_found", message: "Este aviso ya no existe." } });
			}
			reminder.status = "cancelled";
			return route.fulfill({ status: 204 });
		}

		const id = pathname.match(/\/api\/tasks\/([^/]+)$/)?.[1];
		if (id !== undefined) {
			const index = tasks.findIndex((task) => task.id === id);
			const task = tasks[index];
			if (task === undefined) {
				return notFound();
			}
			if (request.method() === "DELETE") {
				tasks.splice(index, 1);
				// In place: every branch above holds this same array.
				for (let at = reminders.length - 1; at >= 0; at--) {
					if (reminders[at]?.task_id === id) {
						reminders.splice(at, 1);
					}
				}
				return route.fulfill({ status: 204 });
			}
			const patch = request.postDataJSON() as Partial<StubTask> & { due_date?: string | null };
			const now = Date.now();
			const { due_date, ...fields } = patch;
			const updated: StubTask = {
				...task,
				...fields,
				...(due_date === undefined ? {} : { due_at: dueDateToMs(due_date) }),
				completed_at:
					patch.status === "done"
						? (task.completed_at ?? now)
						: patch.status === "todo"
							? null
							: task.completed_at,
				updated_at: now,
			};
			tasks[index] = updated;
			if (patch.status === "done") {
				for (const reminder of reminders) {
					if (reminder.task_id === id && reminder.status === "pending") {
						reminder.status = "cancelled";
					}
				}
			}
			return json(200, updated);
		}

		return json(200, { status: "ok" });
	});

	return state;
}

/**
 * Navigates and waits for the shell to be on screen.
 *
 * The shell is code-split and hydrated after the first paint, so a check that
 * runs straight after `goto` would measure an empty document and pass for the
 * wrong reason.
 */
export async function gotoRoute(page: Page, path: string): Promise<void> {
	await page.goto(path);
	await expect(page.locator("[data-slot='view-header'] h1")).toBeVisible();
}

/**
 * docs/DESIGN.md §6: no horizontal page scroll.
 *
 * The document check on its own is not enough: the shell root is
 * `overflow-hidden` on purpose, so an element that is too wide gets *clipped*
 * instead of making the document scroll, and `scrollWidth` stays at the window
 * width. Clipped content is exactly the defect this rule exists to catch, so the
 * second half looks for any box that sticks out past the viewport.
 */
/**
 * Waits until no CSS animation or transition is running. Geometry measured in
 * the middle of one is wrong: the dialog opens with a 95 % → 100 % zoom, and a
 * 44 px button measured during it reads 43 px. That made the touch-target check
 * flaky in CI, where the runner is slower and the measurement lands mid-way.
 */
export async function waitForAnimations(page: Page): Promise<void> {
	await page.evaluate(() =>
		Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => null))),
	);
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
	await waitForAnimations(page);

	const { scrollWidth, innerWidth, offenders } = await page.evaluate(() => {
		const offenders: string[] = [];

		/**
		 * The tables and code blocks of a note scroll sideways on their own, on
		 * purpose: content past the edge is reached by scrolling them, not cut
		 * off. So does the row of links on Hoy (add-quick-links). Only those. Any box with `overflow-y: auto` (the content column,
		 * the scroll box of a sheet) also computes `overflow-x: auto`, so
		 * trusting the computed style would hide a real overflow inside them.
		 */
		const OWN_SCROLLERS = ".markdown table, .markdown pre, [data-slot='today-links']";
		const inOwnScroller = (element: HTMLElement): boolean => {
			const box = element.parentElement?.closest<HTMLElement>(OWN_SCROLLERS);
			if (!box) {
				return false;
			}
			const rect = box.getBoundingClientRect();
			return rect.left >= -0.5 && rect.right <= window.innerWidth + 0.5;
		};

		for (const element of document.querySelectorAll<HTMLElement>("body *")) {
			const rect = element.getBoundingClientRect();
			if (rect.width === 0 && rect.height === 0) {
				continue;
			}
			// Visually hidden on purpose (`sr-only`, Base UI's focus guards): clipped
			// to nothing, so it paints nothing that could be cut off. A real scroll
			// would still be caught by the `scrollWidth` check below.
			const style = getComputedStyle(element);
			if (style.clip === "rect(0px, 0px, 0px, 0px)" || style.clipPath === "inset(50%)") {
				continue;
			}
			if ((rect.right > window.innerWidth + 0.5 || rect.left < -0.5) && !inOwnScroller(element)) {
				const name = `${element.tagName.toLowerCase()}${
					element.getAttribute("data-slot") === null
						? ""
						: `[data-slot="${element.getAttribute("data-slot")}"]`
				}`;
				offenders.push(`${name} (${Math.round(rect.left)}→${Math.round(rect.right)})`);
			}
		}

		return {
			scrollWidth: document.documentElement.scrollWidth,
			innerWidth: window.innerWidth,
			offenders: offenders.slice(0, 5),
		};
	});

	expect(
		scrollWidth,
		`la página hace scroll horizontal a ${innerWidth}px de ancho`,
	).toBeLessThanOrEqual(innerWidth);

	expect(
		offenders,
		`elementos que sobresalen del viewport de ${innerWidth}px: ${offenders.join(", ")}`,
	).toEqual([]);
}

/** docs/DESIGN.md §6: the view's primary action is reachable without scrolling. */
export async function expectVisibleWithoutScrolling(page: Page, target: Locator): Promise<void> {
	await expect(target).toBeVisible();

	const box = await target.boundingBox();
	const viewport = page.viewportSize();

	expect(box, "el elemento no tiene caja de layout").not.toBeNull();
	expect(viewport, "el proyecto de Playwright no tiene viewport").not.toBeNull();

	if (box === null || viewport === null) {
		return;
	}

	expect(box.y, "el elemento queda por encima del viewport").toBeGreaterThanOrEqual(0);
	expect(
		box.y + box.height,
		"el elemento queda por debajo del viewport, hay que desplazarse",
	).toBeLessThanOrEqual(viewport.height);
}

/** docs/DESIGN.md §6: main interactive elements are at least 44 × 44 px. */
export async function expectTactileTargets(targets: Locator): Promise<void> {
	await targets.first().waitFor();
	await waitForAnimations(targets.page());

	const count = await targets.count();
	expect(count, "no hay elementos interactivos que medir").toBeGreaterThan(0);

	const measured = await targets.evaluateAll((nodes) =>
		nodes.map((node) => {
			const element = node as HTMLElement;
			const rect = element.getBoundingClientRect();
			return {
				label:
					element.getAttribute("aria-label") ??
					element.textContent?.trim().slice(0, 40) ??
					element.tagName.toLowerCase(),
				height: rect.height,
				width: rect.width,
			};
		}),
	);

	for (const target of measured) {
		expect(target.height, `altura del área táctil de "${target.label}"`).toBeGreaterThanOrEqual(
			TACTILE_MIN_PX - TACTILE_TOLERANCE_PX,
		);
		expect(target.width, `anchura del área táctil de "${target.label}"`).toBeGreaterThanOrEqual(
			TACTILE_MIN_PX - TACTILE_TOLERANCE_PX,
		);
	}
}

export const test = base.extend<{
	api: StubState;
	tasks: StubTask[];
	reminders: StubReminder[];
	notes: StubNote[];
	links: StubLink[];
}>({
	// Automatic, so every test runs against the stub whether it reads the state
	// or not. One state per test: seed it before navigating, read it after acting.
	api: [
		async ({ page }, use) => {
			await use(await stubApi(page));
		},
		{ auto: true },
	],
	tasks: async ({ api }, use) => {
		await use(api.tasks);
	},
	reminders: async ({ api }, use) => {
		await use(api.reminders);
	},
	notes: async ({ api }, use) => {
		await use(api.notes);
	},
	links: async ({ api }, use) => {
		await use(api.links);
	},
});

export { expect };
