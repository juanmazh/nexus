import type { ReactNode } from "react";
import { Link } from "react-router";
import { ViewHeader } from "@/app/layout/view-header";
import { EmptyState } from "@/components/empty-state";
import { SkeletonList } from "@/components/skeleton";
import { TodayLinks } from "@/features/links/today-links";
import { useLinks } from "@/features/links/use-links";
import type { ListedNote } from "@/features/notes/api";
import { useNotes } from "@/features/notes/use-notes";
import type { Task } from "@/features/tasks/api";
import { useTaskDetail } from "@/features/tasks/task-detail-context";
import { TaskRow } from "@/features/tasks/task-row";
import { useSetTaskStatus, useTasks } from "@/features/tasks/use-tasks";
import { APP_TIMEZONE } from "@/lib/datetime";
import { NowMarker } from "./now-marker";
import { summarizeToday } from "./summary";

/**
 * The root of the application: what is due, what is going to ring and what is
 * pinned, at a glance (add-home-dashboard). Read-only apart from the same two
 * actions a task row has everywhere: complete it and open its detail.
 *
 * It asks for nothing new: the same `useTasks("todo")` and `useNotes("")` that
 * Tareas and Notas use, with the same cache keys, so moving between them does
 * not repeat a request and an optimistic change in one shows in the other
 * (design.md D2). Each block depends on one query only, so a failure in the
 * notes leaves the tasks on screen, and the reverse (D3).
 */
export function TodayPage() {
	const tasks = useTasks("todo");
	const notes = useNotes("");
	const links = useLinks();
	const setStatus = useSetTaskStatus();
	const { openTask } = useTaskDetail();

	const now = Date.now();
	const today = new Intl.DateTimeFormat("es-ES", {
		// Dates are stored in UTC and presented in Madrid (AGENTS.md §5).
		timeZone: APP_TIMEZONE,
		weekday: "long",
		day: "numeric",
		month: "long",
	}).format(now);

	const summary = summarizeToday(tasks.data ?? [], notes.data ?? [], now, APP_TIMEZONE);
	const toggle = (task: Task) =>
		setStatus.mutate({ task, status: task.status === "done" ? "todo" : "done" });

	const nothingToShow =
		tasks.isSuccess &&
		notes.isSuccess &&
		summary.overdue.length === 0 &&
		summary.today.length === 0 &&
		summary.reminders.length === 0 &&
		summary.pinned.length === 0;

	const taskBlocks = [
		["vencidas", "Vencidas", summary.overdue],
		["hoy", "Hoy", summary.today],
		["avisos", "Próximos avisos", summary.reminders],
	] as const;

	return (
		<>
			<ViewHeader title="Hoy" subtitle={today} />
			<div className="px-4">
				<NowMarker />
			</div>

			{/* For tapping and leaving, so above everything else; it does not count as
			    something pending, and while it loads it takes no room (add-quick-links). */}
			{links.data && links.data.length > 0 ? <TodayLinks links={links.data} /> : null}
			{links.isError ? (
				<LoadError message="No se han podido cargar los enlaces." onRetry={links.refetch} />
			) : null}

			{tasks.isPending ? <Loading label="Cargando las tareas…" /> : null}
			{tasks.isError ? (
				<LoadError message="No se han podido cargar las tareas." onRetry={tasks.refetch} />
			) : null}
			{taskBlocks.map(([id, title, list]) =>
				list.length > 0 ? (
					<Block key={id} id={id} title={title} count={list.length}>
						<ul>
							{list.map((task) => (
								<TaskRow key={task.id} task={task} onOpen={openTask} onToggle={toggle} />
							))}
						</ul>
					</Block>
				) : null,
			)}

			{notes.isPending ? <Loading label="Cargando las notas…" /> : null}
			{notes.isError ? (
				<LoadError message="No se han podido cargar las notas fijadas." onRetry={notes.refetch} />
			) : null}
			{summary.pinned.length > 0 ? (
				<Block id="fijadas" title="Notas fijadas" count={summary.pinned.length}>
					<PinnedNotes notes={summary.pinned} more={summary.morePinned} />
				</Block>
			) : null}

			{nothingToShow ? (
				<EmptyState
					title="Nada pendiente para hoy"
					description="Aquí aparecen las tareas vencidas y las de hoy, los avisos de las próximas 24 horas y tus notas fijadas. Añade lo primero con la barra de captura."
				/>
			) : null}
		</>
	);
}

function Block({
	id,
	title,
	count,
	children,
}: {
	id: string;
	title: string;
	count: number;
	children: ReactNode;
}) {
	const headingId = `hoy-${id}`;
	return (
		<section aria-labelledby={headingId} className="pt-4" data-slot="today-block">
			<h2
				id={headingId}
				className="px-4 pb-1 text-xs font-medium tracking-wide text-muted-foreground"
			>
				{title} · {count}
			</h2>
			{children}
		</section>
	);
}

function PinnedNotes({ notes, more }: { notes: ListedNote[]; more: boolean }) {
	return (
		<>
			<ul aria-label="Notas fijadas">
				{notes.map((note) => (
					<li key={note.id} className="border-b border-border last:border-b-0">
						<Link
							to={`/notes/${note.id}`}
							className="flex min-h-11 min-w-0 items-center px-4 py-3 active:bg-muted"
						>
							<span className="min-w-0 truncate font-medium text-foreground">{note.title}</span>
						</Link>
					</li>
				))}
			</ul>
			{more ? (
				<Link
					to="/notes"
					className="flex min-h-11 items-center px-4 text-sm font-medium text-muted-foreground active:bg-muted"
				>
					Ver todas
				</Link>
			) : null}
		</>
	);
}

function Loading({ label }: { label: string }) {
	return (
		<div role="status" aria-live="polite" className="pt-4">
			<span className="sr-only">{label}</span>
			<SkeletonList rows={2} />
		</div>
	);
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => unknown }) {
	return (
		<div role="alert" className="flex flex-col items-start gap-3 px-4 py-6">
			<p className="font-medium text-destructive">{message}</p>
			<button
				type="button"
				onClick={() => void onRetry()}
				className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-base font-medium text-foreground"
			>
				Reintentar
			</button>
		</div>
	);
}
