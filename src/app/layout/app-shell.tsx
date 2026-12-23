import { normalizeLinkUrl } from "@shared/link-url";
import { useEffect, useRef } from "react";
import { Outlet, useLocation, useMatch, useNavigate } from "react-router";
import { ToastHost, toast } from "@/components/toast-host";
import type { LinksPageState } from "@/features/links/links-page";
import { useCreateLink } from "@/features/links/use-links";
import type { NotePageState } from "@/features/notes/note-page";
import { useCreateNote } from "@/features/notes/use-notes";
import { TaskDetailProvider, useTaskDetail } from "@/features/tasks/task-detail-context";
import { useCreateTask } from "@/features/tasks/use-tasks";
import { IS_DEMO } from "@/lib/demo";
import { useIsDesktop } from "@/lib/use-media-query";
import { CaptureBar } from "./capture-bar";
import { DemoBanner } from "./demo-banner";
import { Sidebar } from "./sidebar";
import { TabBar } from "./tab-bar";

/**
 * The shell of the application: fixed height, scroll inside, navigation and
 * capture always in the same place (docs/DESIGN.md §3).
 *
 * `h-dvh` and `overflow-hidden` on the root are what make the document itself
 * never scroll, which is the only way `documentElement.scrollWidth` stays at the
 * window width and the capture bar stays within thumb reach. `min-h-0` on the
 * scrolling column is not optional: without it a `flex-1` refuses to shrink below
 * its content and the overflow escapes to the document (design.md, layout).
 *
 * `Sidebar` and `TabBar` are two components rather than one with conditional
 * classes because each one is mounted only in its own range of viewport: two
 * navigation trees in the DOM would mean two sets of focus stops, and the one
 * that is "hidden" would still be reachable (design.md D2). The same reasoning
 * places the capture bar in two positions, chosen here and not in CSS, so which
 * one exists depends on the viewport and not on a breakpoint.
 *
 * The page owns its own `ViewHeader`, sticky at the top of the scrolling column,
 * so the title of the section is always visible and each section can put its own
 * one action there (the theme switcher in "Más").
 */
export function AppShell() {
	return (
		<TaskDetailProvider>
			<Shell />
		</TaskDetailProvider>
	);
}

function Shell() {
	const isDesktop = useIsDesktop();
	const scrollRef = useRef<HTMLDivElement>(null);
	const { pathname } = useLocation();
	// One mutation for both bars: whichever is on screen creates the task, from
	// any section (design.md D10).
	const createTask = useCreateTask();
	const { openTask } = useTaskDetail();
	// The detail opens once the API has answered, with the real row: the
	// optimistic one has a provisional id and could not take reminders. A
	// rejection propagates, so the bar gets its text back and nothing opens
	// (open-detail-on-capture design.md D2).
	const captureTask = async (title: string) => {
		const saved = await createTask.mutateAsync({ title });
		openTask({ ...saved, next_reminder_at: null });
	};

	// In the list of notes the bar writes notes, and opens the new one in the
	// editor; in a note it is not shown, the editor needs the height
	// (add-notes design.md D4, D7).
	const navigate = useNavigate();
	const createNote = useCreateNote();
	// The router's own matching: it ignores case and a trailing slash, as it
	// does to pick the page.
	const inNotesList = useMatch("/notes") !== null;
	const inNote = useMatch("/notes/:id") !== null;
	// Where the person is when the API answers, not when they sent it.
	const pathnameRef = useRef(pathname);
	pathnameRef.current = pathname;
	const captureNote = async (text: string) => {
		const from = pathnameRef.current;
		const note = await createNote.mutateAsync(text);
		// Only open it if they are still where they captured it; otherwise the
		// note is in the list and a toast says so.
		if (pathnameRef.current === from) {
			const state: NotePageState = { edit: true };
			navigate(`/notes/${note.id}`, { state });
		} else {
			toast.add({ title: "Nota creada" });
		}
	};

	// In Enlaces the bar takes an address: checked here first, so a `javascript:`
	// never reaches the API, and the new link opens to name it (add-quick-links).
	const createLink = useCreateLink();
	const inLinks = useMatch("/more/links") !== null;
	const captureLink = async (text: string) => {
		const checked = normalizeLinkUrl(text);
		if (!checked.ok) {
			toast.add({ title: "No se ha podido guardar el enlace", description: checked.message });
			throw new Error(checked.message);
		}
		const from = pathnameRef.current;
		const link = await createLink.mutateAsync({ url: checked.url });
		if (pathnameRef.current === from) {
			const state: LinksPageState = { open: link.id };
			navigate("/more/links", { state, replace: true });
		} else {
			toast.add({ title: "Enlace guardado" });
		}
	};

	const capture = inNotesList ? captureNote : inLinks ? captureLink : captureTask;
	const placeholder = inNotesList
		? "Añade una nota…"
		: inLinks
			? "Pega una dirección…"
			: "Añade una tarea…";

	// A new section starts at its own beginning, never halfway down.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `pathname` is the trigger, not something the body reads
	useEffect(() => {
		scrollRef.current?.scrollTo({ top: 0 });
	}, [pathname]);

	return (
		<div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
			{isDesktop ? <Sidebar /> : null}

			<div className="flex min-h-0 min-w-0 flex-1 flex-col">
				{IS_DEMO ? <DemoBanner /> : null}

				{isDesktop && !inNote ? (
					<header
						data-slot="app-header"
						className="shrink-0 border-b border-border bg-background pt-[env(safe-area-inset-top)]"
					>
						{/* Aligned with the content column, not stretched across the whole window. */}
						<div className="mx-auto w-full max-w-2xl">
							<CaptureBar placeholder={placeholder} className="border-t-0" onSubmit={capture} />
						</div>
					</header>
				) : null}

				<main
					ref={scrollRef}
					data-slot="app-content"
					className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
				>
					{/* A list stretched to 1,900 px cannot be read (docs/DESIGN.md §3). */}
					<div className="mx-auto w-full max-w-2xl pb-6">
						<Outlet />
					</div>
				</main>

				{isDesktop || inNote ? null : <CaptureBar placeholder={placeholder} onSubmit={capture} />}

				{isDesktop ? null : <TabBar />}
			</div>

			{/* One host for the whole application, mounted above every page. */}
			<ToastHost />
		</div>
	);
}
