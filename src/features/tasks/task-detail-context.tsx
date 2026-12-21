import {
	Component,
	type ComponentType,
	createContext,
	lazy,
	type ReactNode,
	Suspense,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";
import { toast } from "@/components/toast-host";
import type { Task } from "./api";

/**
 * The task detail, once for the whole application (open-detail-on-capture
 * design.md D1). The list opens it when a row is tapped and the capture bar when
 * a task has just been created, from whichever section is on screen, so it has
 * to live above the pages and not inside `/tasks`.
 *
 * Its code is not part of the initial load (lazy-task-detail design.md): the
 * form, the reminders and the overlay arrive in their own chunk, fetched while
 * the browser is idle after the first paint, or on the first `openTask` if that
 * comes sooner.
 */

type TaskDetail = { openTask: (task: Task) => void };

type SheetProps = { task: Task | null; onClose: () => void };
export type TaskDetailModule = { TaskDetailSheet: ComponentType<SheetProps> };

const TaskDetailContext = createContext<TaskDetail | null>(null);

let pending: Promise<TaskDetailModule> | null = null;

/**
 * The one `import()` of the detail, shared by the idle preload and `lazy()`.
 * A rejected promise is forgotten, so the next attempt asks the network again
 * instead of replaying the failure (design.md D3).
 */
export function loadTaskDetail(): Promise<TaskDetailModule> {
	pending ??= import("./task-detail-sheet").catch((error: unknown) => {
		pending = null;
		throw error;
	});
	return pending;
}

/** Calls `run` when the browser is idle, or after 2 s where it cannot say (design.md D2). */
function whenIdle(run: () => void): () => void {
	if (typeof window.requestIdleCallback === "function") {
		const id = window.requestIdleCallback(run);
		return () => window.cancelIdleCallback(id);
	}
	const id = window.setTimeout(run, 2000);
	return () => window.clearTimeout(id);
}

export const LOAD_ERROR_MESSAGE = "No se ha podido abrir la tarea. Inténtalo de nuevo.";

type BoundaryProps = { children: ReactNode; onError: () => void };

/** Keeps a chunk that never arrived from taking the shell down with it. */
class LoadBoundary extends Component<BoundaryProps, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	componentDidCatch() {
		this.props.onError();
	}

	render() {
		return this.state.failed ? null : this.props.children;
	}
}

export function TaskDetailProvider({
	children,
	load = loadTaskDetail,
}: {
	children: ReactNode;
	/** Only for tests: how the code of the detail is fetched. */
	load?: () => Promise<TaskDetailModule>;
}) {
	const [task, setTask] = useState<Task | null>(null);
	// Mounted from the first opening on, and kept, so closing still animates
	// (design.md D1). `attempt` gives a fresh `lazy()` after a failure, because
	// `lazy()` keeps a rejection forever.
	const [opened, setOpened] = useState(false);
	const [attempt, setAttempt] = useState(0);

	const value = useMemo<TaskDetail>(
		() => ({
			openTask: (next) => {
				setOpened(true);
				setTask(next);
			},
		}),
		[],
	);

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new `attempt` is what asks for a new lazy component.
	const Sheet = useMemo(
		() => lazy(() => load().then((module) => ({ default: module.TaskDetailSheet }))),
		[load, attempt],
	);

	useEffect(
		() =>
			whenIdle(() => {
				// A failed preload is not an error yet: opening a task tries again.
				load().catch(() => {});
			}),
		[load],
	);

	const onLoadError = () => {
		toast.add({ title: LOAD_ERROR_MESSAGE });
		setTask(null);
		setOpened(false);
		setAttempt((n) => n + 1);
	};

	return (
		<TaskDetailContext.Provider value={value}>
			{children}
			{opened && (
				<LoadBoundary key={attempt} onError={onLoadError}>
					<Suspense fallback={null}>
						<Sheet task={task} onClose={() => setTask(null)} />
					</Suspense>
				</LoadBoundary>
			)}
		</TaskDetailContext.Provider>
	);
}

export function useTaskDetail(): TaskDetail {
	const context = useContext(TaskDetailContext);
	if (!context) {
		throw new Error("useTaskDetail needs a TaskDetailProvider above it (AppShell mounts one).");
	}
	return context;
}
