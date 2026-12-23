import type { QuietHours, RepeatUnit } from "@shared/recurrence";

/**
 * The state of the demo (add-demo-mode design.md D4): what the Worker keeps in
 * D1, kept here in memory and copied to `sessionStorage` after every write, so
 * a reload keeps the changes and closing the tab forgets them.
 */

export type DemoTask = {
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

export type DemoReminder = {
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
	repeat_unit: RepeatUnit | null;
};

export type DemoNote = {
	id: string;
	title: string;
	content: string;
	pinned: boolean;
	created_at: number;
	updated_at: number;
};

export type DemoLink = {
	id: string;
	url: string;
	title: string | null;
	group: string | null;
	position: number;
	created_at: number;
	updated_at: number;
};

export type DemoState = {
	tasks: DemoTask[];
	reminders: DemoReminder[];
	notes: DemoNote[];
	links: DemoLink[];
	quiet: QuietHours;
};

export const DEMO_STORAGE_KEY = "nexus:demo";

/** A getter, because touching `sessionStorage` can itself throw (privacy modes). */
export type StorageAccess = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

const browserStorage: StorageAccess = () => window.sessionStorage;

/** The saved state, or `null` when there is none or it cannot be read. */
export function loadState(storage: StorageAccess = browserStorage): DemoState | null {
	try {
		const raw = storage().getItem(DEMO_STORAGE_KEY);
		if (raw === null) {
			return null;
		}
		const parsed = JSON.parse(raw) as Partial<DemoState>;
		if (
			!Array.isArray(parsed.tasks) ||
			!Array.isArray(parsed.reminders) ||
			!Array.isArray(parsed.notes)
		) {
			return null;
		}
		return {
			tasks: parsed.tasks,
			reminders: parsed.reminders,
			notes: parsed.notes,
			// A session saved before the links existed simply has none.
			links: Array.isArray(parsed.links) ? parsed.links : [],
			quiet: parsed.quiet ?? null,
		};
	} catch {
		return null;
	}
}

/** Best effort: without storage the demo still works, only in memory. */
export function saveState(state: DemoState, storage: StorageAccess = browserStorage): void {
	try {
		storage().setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
	} catch {
		// Nothing to do: the next write tries again.
	}
}

/** Forgets the session's changes; the next load starts from the seed. */
export function clearState(storage: StorageAccess = browserStorage): void {
	try {
		storage().removeItem(DEMO_STORAGE_KEY);
	} catch {
		// Same as above.
	}
}
