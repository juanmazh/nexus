import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NAV_ITEMS } from "@/app/navigation";
import { type TaskDetailModule, TaskDetailProvider } from "@/features/tasks/task-detail-context";
import { failJson, makeTask, okJson, withQueryClient } from "@/features/tasks/test-helpers";
import { TodayPage } from "./today-page";

const api = vi.hoisted(() => ({
	tasks: vi.fn(),
	patch: vi.fn(),
	notes: vi.fn(),
	links: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
	client: {
		api: {
			tasks: Object.assign({ $get: api.tasks }, { ":id": { $patch: api.patch } }),
			notes: { $get: api.notes },
			links: { $get: api.links },
		},
	},
}));

// Wednesday 7 October 2026, 18:00 in Madrid.
const NOW = Date.UTC(2026, 9, 7, 16, 0);
const HOUR = 60 * 60 * 1000;

function quickLink(url: string, title: string | null, group: string | null, position: number) {
	return { id: crypto.randomUUID(), url, title, group, position, created_at: 0, updated_at: 0 };
}

function note(title: string, pinned = true) {
	return { id: crypto.randomUUID(), title, pinned, updated_at: 0, excerpt: "" };
}

/** Never resolves: the detail is not what these tests look at. */
const neverLoads = () => new Promise<TaskDetailModule>(() => {});

function renderToday() {
	const { wrapper: Wrapper } = withQueryClient();
	return render(
		<Wrapper>
			<MemoryRouter>
				<TaskDetailProvider load={neverLoads}>
					<TodayPage />
				</TaskDetailProvider>
			</MemoryRouter>
		</Wrapper>,
	);
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(NOW);
	api.tasks.mockResolvedValue(okJson([]));
	api.notes.mockResolvedValue(okJson([]));
	api.links.mockResolvedValue(okJson([]));
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	for (const fn of Object.values(api)) {
		fn.mockReset();
	}
});

describe("TodayPage", () => {
	it("shows the title of the section as its h1", () => {
		renderToday();

		expect(screen.getByRole("heading", { level: 1, name: "Hoy" })).toBeInTheDocument();
	});

	it("names the section the same way the navigation does", () => {
		renderToday();

		const hoy = NAV_ITEMS.find((item) => item.to === "/");
		expect(hoy?.label).toBe(screen.getByRole("heading", { level: 1 }).textContent);
	});

	it("shows the date in Madrid and marks 'now' without relying on colour alone", () => {
		renderToday();

		expect(screen.getByText("miércoles, 7 de octubre")).toBeInTheDocument();
		const marker = document.querySelector("[data-slot='now-marker']");
		expect(screen.getByText("Ahora")).toBeInTheDocument();
		expect(marker?.textContent).toMatch(/18:00/);
	});

	it("shows a skeleton while the summary loads", () => {
		api.tasks.mockReturnValue(new Promise(() => {}));
		api.notes.mockReturnValue(new Promise(() => {}));

		renderToday();

		expect(screen.getByText("Cargando las tareas…")).toBeInTheDocument();
		expect(screen.getByText("Cargando las notas…")).toBeInTheDocument();
		expect(screen.queryByText("Nada pendiente para hoy")).not.toBeInTheDocument();
	});

	it("shows the four blocks in order, each with its count", async () => {
		api.tasks.mockResolvedValue(
			okJson([
				makeTask({ title: "Renovar el DNI", due_at: Date.UTC(2026, 9, 5, 10) }),
				makeTask({ title: "Comprar pan", due_at: Date.UTC(2026, 9, 7, 9) }),
				makeTask({ title: "Llamar al taller", next_reminder_at: NOW + 3 * HOUR }),
			]),
		);
		api.notes.mockResolvedValue(okJson([note("Ideas para el blog"), note("Suelta", false)]));

		renderToday();

		const headings = await screen.findAllByRole("heading", { level: 2 });
		expect(headings.map((h) => h.textContent)).toEqual([
			"Vencidas · 1",
			"Hoy · 1",
			"Próximos avisos · 1",
			"Notas fijadas · 1",
		]);
		const reminders = screen.getByRole("region", { name: "Próximos avisos · 1" });
		expect(within(reminders).getByText("Llamar al taller")).toBeInTheDocument();
		expect(within(reminders).getByText(/21:00/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ideas para el blog" })).toHaveAttribute(
			"href",
			expect.stringMatching(/^\/notes\//),
		);
		expect(screen.queryByText("Suelta")).not.toBeInTheDocument();
		expect(screen.queryByText("Nada pendiente para hoy")).not.toBeInTheDocument();
	});

	it("leaves out an empty block and offers 'Ver todas' past five pinned notes", async () => {
		api.notes.mockResolvedValue(
			okJson(Array.from({ length: 6 }, (_, i) => note(`Fijada ${i + 1}`))),
		);

		renderToday();

		expect(await screen.findByRole("heading", { name: "Notas fijadas · 5" })).toBeInTheDocument();
		expect(screen.queryByRole("heading", { name: /^Vencidas/ })).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver todas" })).toHaveAttribute("href", "/notes");
	});

	it("shows the empty state when there is nothing for today", async () => {
		api.tasks.mockResolvedValue(
			okJson([makeTask({ title: "Mañana", due_at: Date.UTC(2026, 9, 8, 10) })]),
		);

		renderToday();

		expect(
			await screen.findByRole("heading", { name: "Nada pendiente para hoy" }),
		).toBeInTheDocument();
		expect(screen.getByText(/Añade lo primero con la barra de captura/)).toBeInTheDocument();
		expect(screen.queryByText("Mañana")).not.toBeInTheDocument();
	});

	it("keeps the tasks on screen when only the notes fail, and retries them", async () => {
		api.tasks.mockResolvedValue(
			okJson([makeTask({ title: "Comprar pan", due_at: Date.UTC(2026, 9, 7, 9) })]),
		);
		api.notes.mockResolvedValueOnce(failJson("caída")).mockResolvedValue(okJson([note("Lista")]));
		const user = userEvent.setup();

		renderToday();

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("No se han podido cargar las notas fijadas.");
		expect(screen.getByText("Comprar pan")).toBeInTheDocument();

		await user.click(within(alert).getByRole("button", { name: "Reintentar" }));
		expect(await screen.findByRole("link", { name: "Lista" })).toBeInTheDocument();
	});

	it("completes a task from Hoy and takes it out of the summary", async () => {
		const task = makeTask({ title: "Comprar pan", due_at: Date.UTC(2026, 9, 7, 9) });
		// The refetch after completing answers like the API would: without it.
		api.tasks.mockResolvedValueOnce(okJson([task])).mockResolvedValue(okJson([]));
		api.patch.mockResolvedValue(okJson({ ...task, status: "done", completed_at: NOW }));
		const user = userEvent.setup();

		renderToday();

		await user.click(await screen.findByRole("button", { name: "Completar Comprar pan" }));

		await waitFor(() =>
			expect(screen.queryByRole("heading", { name: /^Hoy ·/ })).not.toBeInTheDocument(),
		);
		expect(api.patch).toHaveBeenCalled();
	});

	it("cannot force a sideways scroll at 360 px", () => {
		renderToday();

		// jsdom has no layout, so the measured version of this check is
		// Playwright's (docs/DESIGN.md §6). What can be checked here is the cause:
		// nothing fixes a width in pixels.
		for (const element of document.querySelectorAll<HTMLElement>("[style]")) {
			expect(element.style.width).toBe("");
			expect(element.style.minWidth).toBe("");
		}
	});

	it("shows the links above everything else, in their order, opening in a new tab", async () => {
		api.links.mockResolvedValue(
			okJson([
				quickLink("https://banco.example/", "Banco", null, 0),
				quickLink("https://www.correo.example/", null, null, 1),
			]),
		);
		api.tasks.mockResolvedValue(okJson([makeTask({ title: "Vencida", due_at: NOW - 30 * HOUR })]));
		renderToday();

		const block = await screen.findByRole("region", { name: /Enlaces/ });
		const links = within(within(block).getByRole("list", { name: "Enlaces" })).getAllByRole("link");
		expect(links.map((link) => link.textContent)).toEqual(["BBanco", "Ccorreo.example"]);
		expect(links[0]).toHaveAttribute("target", "_blank");
		expect(links[0]).toHaveAttribute("rel", "noopener noreferrer");
		expect(within(block).getByRole("link", { name: "Gestionar" })).toHaveAttribute(
			"href",
			"/more/links",
		);
		const regions = screen
			.getAllByRole("region")
			.map((region) => region.getAttribute("aria-labelledby"));
		expect(regions.indexOf("hoy-enlaces")).toBeLessThan(regions.indexOf("hoy-vencidas"));
	});

	it("does not count the links as something pending", async () => {
		api.links.mockResolvedValue(okJson([quickLink("https://banco.example/", "Banco", null, 0)]));
		renderToday();

		expect(await screen.findByText("Nada pendiente para hoy")).toBeInTheDocument();
		expect(screen.getByRole("region", { name: /Enlaces/ })).toBeInTheDocument();
	});
});
