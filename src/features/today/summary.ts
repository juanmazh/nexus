import type { ListedNote } from "@/features/notes/api";
import type { Task } from "@/features/tasks/api";
import { groupTasks } from "@/features/tasks/group";

/** How far ahead "Próximos avisos" looks (add-home-dashboard design.md D1). */
export const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/** How many pinned notes Hoy shows before "Ver todas". */
export const PINNED_LIMIT = 5;

type ReminderTask = Pick<Task, "next_reminder_at">;

export type TodaySummary<T, N> = {
	overdue: T[];
	today: T[];
	/** Pending tasks with a reminder in `[now, now + 24 h)`, soonest first. */
	reminders: T[];
	pinned: N[];
	/** Whether there are more pinned notes than `pinned` holds. */
	morePinned: boolean;
};

/**
 * What Hoy shows, decided in one pure place with `now` injected, so "today" and
 * "the next 24 hours" are a fixed moment in a test. The page only paints this.
 *
 * Overdue and today come from `groupTasks`, in the API's order, so Hoy and
 * Tareas can never disagree about which day a task belongs to. A task can be
 * both "today" and in "reminders": they answer different questions (what is
 * due, what is going to ring).
 */
export function summarizeToday<
	T extends Parameters<typeof groupTasks>[0][number] & ReminderTask,
	N extends Pick<ListedNote, "pinned">,
>(tasks: T[], notes: N[], now: number, tz: string): TodaySummary<T, N> {
	const { overdue, today } = groupTasks(tasks, now, tz);

	const reminders = tasks
		.filter(
			(task) =>
				task.status !== "done" &&
				task.next_reminder_at !== null &&
				task.next_reminder_at >= now &&
				task.next_reminder_at < now + REMINDER_WINDOW_MS,
		)
		.sort((a, b) => (a.next_reminder_at ?? 0) - (b.next_reminder_at ?? 0));

	const allPinned = notes.filter((note) => note.pinned);

	return {
		overdue,
		today,
		reminders,
		pinned: allPinned.slice(0, PINNED_LIMIT),
		morePinned: allPinned.length > PINNED_LIMIT,
	};
}
