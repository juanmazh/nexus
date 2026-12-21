import { describe, expect, it } from "vitest";
import { makeTask } from "@/features/tasks/test-helpers";
import { PINNED_LIMIT, summarizeToday } from "./summary";

const TZ = "Europe/Madrid";
// Wednesday 7 October 2026, 18:00 in Madrid.
const NOW = Date.UTC(2026, 9, 7, 16, 0);
const HOUR = 60 * 60 * 1000;

function note(id: string, pinned: boolean) {
	return { id, title: id, pinned, updated_at: 0 };
}

describe("summarizeToday", () => {
	it("keeps the overdue and the today tasks in the order of the API", () => {
		const late = makeTask({ title: "Vencida", due_at: Date.UTC(2026, 9, 5, 10) });
		const todayB = makeTask({ title: "Hoy B", due_at: Date.UTC(2026, 9, 7, 20) });
		const todayA = makeTask({ title: "Hoy A", due_at: Date.UTC(2026, 9, 7, 9) });
		const later = makeTask({ title: "Mañana", due_at: Date.UTC(2026, 9, 8, 10) });
		const undated = makeTask({ title: "Sin fecha" });

		const summary = summarizeToday([late, todayB, todayA, later, undated], [], NOW, TZ);

		expect(summary.overdue.map((t) => t.title)).toEqual(["Vencida"]);
		expect(summary.today.map((t) => t.title)).toEqual(["Hoy B", "Hoy A"]);
	});

	it("uses the day of Madrid, not of UTC", () => {
		// 23:30 UTC on the 7th is already the 8th in Madrid: not today.
		const lateNight = makeTask({ title: "Medianoche", due_at: Date.UTC(2026, 9, 7, 22, 30) });

		expect(summarizeToday([lateNight], [], NOW, TZ).today).toEqual([]);
	});

	it("lists only the reminders of the next 24 hours, soonest first", () => {
		const inThree = makeTask({ title: "En 3 h", next_reminder_at: NOW + 3 * HOUR });
		const inOne = makeTask({ title: "En 1 h", next_reminder_at: NOW + HOUR });
		const inTwoDays = makeTask({ title: "En 2 días", next_reminder_at: NOW + 48 * HOUR });
		const edge = makeTask({ title: "Justo 24 h", next_reminder_at: NOW + 24 * HOUR });
		const past = makeTask({ title: "Pasado", next_reminder_at: NOW - HOUR });

		const summary = summarizeToday([inThree, inOne, inTwoDays, edge, past], [], NOW, TZ);

		expect(summary.reminders.map((t) => t.title)).toEqual(["En 1 h", "En 3 h"]);
	});

	it("leaves completed tasks out of every block", () => {
		const done = makeTask({
			status: "done",
			due_at: Date.UTC(2026, 9, 7, 9),
			next_reminder_at: NOW + HOUR,
		});

		const summary = summarizeToday([done], [], NOW, TZ);

		expect(summary.today).toEqual([]);
		expect(summary.reminders).toEqual([]);
	});

	it("shows up to five pinned notes and says when there are more", () => {
		const notes = [
			note("suelta", false),
			...Array.from({ length: 7 }, (_, i) => note(`fijada-${i}`, true)),
		];

		const summary = summarizeToday([], notes, NOW, TZ);

		expect(summary.pinned).toHaveLength(PINNED_LIMIT);
		expect(summary.pinned.every((n) => n.pinned)).toBe(true);
		expect(summary.morePinned).toBe(true);
		expect(summarizeToday([], notes.slice(0, 3), NOW, TZ).morePinned).toBe(false);
	});
});
