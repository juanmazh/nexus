import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Task } from "./api";
import {
	LOAD_ERROR_MESSAGE,
	type TaskDetailModule,
	TaskDetailProvider,
	useTaskDetail,
} from "./task-detail-context";
import { makeTask } from "./test-helpers";

const toast = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock("@/components/toast-host", () => ({ toast }));

/** Stands in for the real sheet: says whether it is mounted and what it shows. */
const fakeModule: TaskDetailModule = {
	TaskDetailSheet: ({ task, onClose }: { task: Task | null; onClose: () => void }) => (
		<div data-testid="sheet">
			{task ? task.title : "cerrado"}
			<button type="button" onClick={onClose}>
				Cerrar
			</button>
		</div>
	),
};

function Opener({ task }: { task: Task }) {
	const { openTask } = useTaskDetail();
	return (
		<button type="button" onClick={() => openTask(task)}>
			Abrir
		</button>
	);
}

function renderProvider(load: () => Promise<TaskDetailModule>) {
	const task = makeTask({ title: "Comprar pan" });
	return render(
		<TaskDetailProvider load={load}>
			<Opener task={task} />
		</TaskDetailProvider>,
	);
}

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	toast.add.mockReset();
});

describe("TaskDetailProvider", () => {
	it("does not render the detail before a task is opened", () => {
		renderProvider(vi.fn(() => new Promise<TaskDetailModule>(() => {})));

		expect(screen.queryByTestId("sheet")).not.toBeInTheDocument();
	});

	it("loads the detail on the first opening and keeps it mounted after closing", async () => {
		const user = userEvent.setup();
		renderProvider(vi.fn(async () => fakeModule));

		await user.click(screen.getByRole("button", { name: "Abrir" }));
		expect(await screen.findByText("Comprar pan")).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Cerrar" }));
		// Still mounted, so the overlay can animate its way out.
		expect(screen.getByTestId("sheet")).toHaveTextContent("cerrado");
	});

	it("preloads the detail when the browser is idle", async () => {
		vi.useFakeTimers();
		// Without `requestIdleCallback` it falls back to a 2 s timer.
		vi.stubGlobal("requestIdleCallback", undefined);
		const load = vi.fn(async () => fakeModule);

		renderProvider(load);
		expect(load).not.toHaveBeenCalled();

		await act(async () => {
			vi.advanceTimersByTime(2000);
		});
		expect(load).toHaveBeenCalledTimes(1);
		// Preloading does not open anything.
		expect(screen.queryByTestId("sheet")).not.toBeInTheDocument();
	});

	it("says so when the code cannot be fetched, keeps the shell and tries again next time", async () => {
		const user = userEvent.setup();
		// An idle moment that never comes: the opening is what fetches the code.
		vi.stubGlobal("requestIdleCallback", () => 0);
		vi.stubGlobal("cancelIdleCallback", () => {});
		const load = vi
			.fn<() => Promise<TaskDetailModule>>()
			.mockRejectedValueOnce(new TypeError("Failed to fetch dynamically imported module"))
			.mockResolvedValue(fakeModule);
		// React logs the error the boundary catches; that is the expected path here.
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

		renderProvider(load);
		await user.click(screen.getByRole("button", { name: "Abrir" }));

		await vi.waitFor(() => expect(toast.add).toHaveBeenCalledWith({ title: LOAD_ERROR_MESSAGE }));
		expect(screen.queryByTestId("sheet")).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Abrir" })).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Abrir" }));
		expect(await screen.findByText("Comprar pan")).toBeInTheDocument();
		expect(load).toHaveBeenCalledTimes(2);
		consoleError.mockRestore();
	});
});
