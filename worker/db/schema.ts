import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Single source of truth for the data model.
 *
 * Every instant is an `integer` of epoch milliseconds in UTC, never text and
 * never a local time: the timezone only exists when the value is shown or when
 * a day is compared (`docs/ARCHITECTURE.md` ADR-006).
 */
export const tasks = sqliteTable(
	"tasks",
	{
		id: text("id").primaryKey(),
		title: text("title").notNull(),
		notes: text("notes"),
		status: text("status", { enum: ["todo", "done"] })
			.notNull()
			.default("todo"),
		priority: text("priority", { enum: ["low", "medium", "high"] })
			.notNull()
			.default("medium"),
		due_at: integer("due_at", { mode: "number" }),
		completed_at: integer("completed_at", { mode: "number" }),
		created_at: integer("created_at", { mode: "number" }).notNull(),
		updated_at: integer("updated_at", { mode: "number" }).notNull(),
	},
	(table) => [
		// Covers the dominant read: pending tasks ordered by due date, and the
		// `overdue` filter, which is the same predicate on the same column.
		index("tasks_status_due_at_idx").on(table.status, table.due_at),
		// The "Hechas" toggle filters by status and orders by completed date, and
		// the label needs the count, so this index serves the WHERE, the ORDER BY
		// and the walk of the rows it returns.
		index("tasks_status_completed_at_idx").on(table.status, table.completed_at),
	],
);

/**
 * A reminder belongs to exactly one task and is sent by the cron
 * (`docs/ARCHITECTURE.md §3.3`). Rows are never deleted on cancel: the status
 * moves to `cancelled`, so a reminder being cancelled while the job sends it
 * cannot vanish under the job's feet (add-reminders design.md D4).
 *
 * The foreign key cascades, but deleting a task also deletes its reminders
 * explicitly in the same batch: the cascade depends on `PRAGMA foreign_keys`
 * being on for the connection, and a rule the spec promises must not depend on a
 * pragma (design.md D1).
 */
export const reminders = sqliteTable(
	"reminders",
	{
		id: text("id").primaryKey(),
		task_id: text("task_id")
			.notNull()
			.references(() => tasks.id, { onDelete: "cascade" }),
		remind_at: integer("remind_at", { mode: "number" }).notNull(),
		// Only `telegram` today; the column exists so a second channel does not
		// need a migration (add-email-channel).
		channel: text("channel", { enum: ["telegram"] })
			.notNull()
			.default("telegram"),
		status: text("status", { enum: ["pending", "sent", "failed", "cancelled"] })
			.notNull()
			.default("pending"),
		attempts: integer("attempts", { mode: "number" }).notNull().default(0),
		last_error: text("last_error"),
		sent_at: integer("sent_at", { mode: "number" }),
		created_at: integer("created_at", { mode: "number" }).notNull(),
		// A recurring reminder has both, a one-off one neither (add-recurring-reminders
		// design.md D1). On each send it moves to its next occurrence instead of
		// becoming `sent`; `sent_at` then holds the last send.
		repeat_every: integer("repeat_every", { mode: "number" }),
		repeat_unit: text("repeat_unit", { enum: ["hours", "days"] }),
	},
	(table) => [
		// The cron's only read: pending reminders whose time has come, oldest first.
		index("reminders_status_remind_at_idx").on(table.status, table.remind_at),
		// The detail (pending reminders of one task, in order) and the next
		// reminder of each task in the list are both a seek on this index.
		index("reminders_task_status_remind_at_idx").on(table.task_id, table.status, table.remind_at),
	],
);

/**
 * Settings of the single person using Nexus: one row, `id = 1`. Today only the
 * quiet hours of recurring reminders, as `HH:mm` in Europe/Madrid; both null
 * means "no quiet hours", and a missing row means the default 23:00–08:00
 * (add-recurring-reminders design.md D3).
 */
export const settings = sqliteTable("settings", {
	id: integer("id", { mode: "number" }).primaryKey(),
	quiet_start: text("quiet_start"),
	quiet_end: text("quiet_end"),
	updated_at: integer("updated_at", { mode: "number" }).notNull(),
});

/**
 * Notes in Markdown (add-notes design.md D1). `title` and `search_text` are
 * derived from `content` by the Worker on every write and never accepted from
 * the API: the list is painted from `title` and searched through `search_text`
 * without reading every note in full.
 */
export const notes = sqliteTable(
	"notes",
	{
		id: text("id").primaryKey(),
		title: text("title").notNull(),
		content: text("content").notNull(),
		// Title and content in lower case and without diacritics, so "cancion"
		// finds "Canción" with a plain LIKE (design.md D2).
		search_text: text("search_text").notNull(),
		pinned: integer("pinned", { mode: "boolean" }).notNull().default(false),
		created_at: integer("created_at", { mode: "number" }).notNull(),
		updated_at: integer("updated_at", { mode: "number" }).notNull(),
	},
	(table) => [
		// The list: pinned first, then the most recently changed.
		index("notes_pinned_updated_at_idx").on(table.pinned, table.updated_at),
	],
);

/**
 * Quick links (add-quick-links). `position` is the manual order, rewritten as a
 * whole by `PUT /api/links/order`, so it never has gaps or ties. The column is
 * `group_name` because `group` is an SQL keyword; the API calls it `group`.
 */
export const links = sqliteTable(
	"links",
	{
		id: text("id").primaryKey(),
		url: text("url").notNull(),
		title: text("title"),
		group: text("group_name"),
		position: integer("position", { mode: "number" }).notNull(),
		created_at: integer("created_at", { mode: "number" }).notNull(),
		updated_at: integer("updated_at", { mode: "number" }).notNull(),
	},
	(table) => [index("links_position_idx").on(table.position)],
);
