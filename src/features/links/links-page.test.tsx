import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { okJson, withQueryClient } from "@/features/tasks/test-helpers";
import { LinksPage } from "./links-page";

const api = vi.hoisted(() => ({
	list: vi.fn(),
	order: vi.fn(),
	patch: vi.fn(),
	remove: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
	client: {
		api: {
			links: {
				$get: api.list,
				order: { $put: api.order },
				":id": { $patch: api.patch, $delete: api.remove },
			},
		},
	},
}));

function quickLink(url: string, title: string | null, group: string | null) {
	return { id: crypto.randomUUID(), url, title, group, position: 0, created_at: 0, updated_at: 0 };
}

function renderPage() {
	const { wrapper: Wrapper } = withQueryClient();
	return render(
		<Wrapper>
			<MemoryRouter initialEntries={["/more/links"]}>
				<LinksPage />
			</MemoryRouter>
		</Wrapper>,
	);
}

const trabajo = quickLink("https://intranet.example/", "Intranet", "Trabajo");
const suelto = quickLink("https://www.correo.example/", null, null);
const banco = quickLink("https://banco.example/", "Banco", "Casa");
const panel = quickLink("https://panel.example/", "Panel", "Trabajo");

beforeEach(() => {
	api.list.mockResolvedValue(okJson([trabajo, suelto, banco, panel]));
});

afterEach(() => {
	cleanup();
	for (const fn of Object.values(api)) {
		fn.mockReset();
	}
});

describe("LinksPage", () => {
	it("groups the links in the order each group first appears, the loose ones last", async () => {
		renderPage();

		await screen.findByText("Intranet");
		expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
			"Trabajo",
			"Casa",
			"Sin grupo",
		]);
		const correo = screen.getByRole("link", { name: /correo\.example/ });
		expect(correo).toHaveAttribute("href", "https://www.correo.example/");
		expect(correo).toHaveAttribute("target", "_blank");
		expect(correo).toHaveAttribute("rel", "noopener noreferrer");
	});

	it("moves a link inside its group and sends the whole order", async () => {
		api.order.mockImplementation(async () => okJson([panel, trabajo, banco, suelto]));
		const user = userEvent.setup();
		renderPage();

		expect(await screen.findByRole("button", { name: "Subir Intranet" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Bajar Panel" })).toBeDisabled();
		await user.click(screen.getByRole("button", { name: "Subir Panel" }));

		await waitFor(() => expect(api.order).toHaveBeenCalledTimes(1));
		expect(api.order.mock.calls[0]?.[0]).toEqual({
			json: { ids: [panel.id, trabajo.id, banco.id, suelto.id] },
		});
		const trabajoGroup = screen.getByRole("region", { name: "Trabajo" });
		expect(
			within(trabajoGroup)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["PPanelpanel.example", "IIntranetintranet.example"]);
	});

	it("does not save an address that is not the web", async () => {
		const user = userEvent.setup();
		renderPage();

		await user.click(await screen.findByRole("button", { name: "Editar Banco" }));
		const field = screen.getByLabelText("Dirección");
		await user.clear(field);
		await user.type(field, "javascript:alert(1)");
		await user.click(screen.getByRole("button", { name: "Guardar enlace" }));

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Solo se pueden guardar direcciones web (http o https).",
		);
		expect(api.patch).not.toHaveBeenCalled();
	});

	it("saves the edit with the address normalized", async () => {
		api.patch.mockImplementation(async () =>
			okJson({ ...banco, url: "https://banco.example/app", title: "Mi banco" }),
		);
		const user = userEvent.setup();
		renderPage();

		await user.click(await screen.findByRole("button", { name: "Editar Banco" }));
		const url = screen.getByLabelText("Dirección");
		await user.clear(url);
		await user.type(url, "banco.example/app");
		const title = screen.getByLabelText("Título");
		await user.clear(title);
		await user.type(title, "Mi banco");
		await user.click(screen.getByRole("button", { name: "Guardar enlace" }));

		await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
		expect(api.patch.mock.calls[0]?.[0]).toEqual({
			param: { id: banco.id },
			json: { url: "https://banco.example/app", title: "Mi banco", group: "Casa" },
		});
		expect(await screen.findByText("Mi banco")).toBeInTheDocument();
	});

	it("deletes only after confirming", async () => {
		api.remove.mockResolvedValue(okJson(null, 204));
		const user = userEvent.setup();
		renderPage();

		await user.click(await screen.findByRole("button", { name: "Editar Banco" }));
		await user.click(screen.getByRole("button", { name: "Borrar" }));
		expect(api.remove).not.toHaveBeenCalled();
		await user.click(screen.getByRole("button", { name: "Borrar enlace" }));

		await waitFor(() => expect(api.remove).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByText("Banco")).not.toBeInTheDocument());
	});

	it("explains how to add the first one", async () => {
		api.list.mockResolvedValue(okJson([]));
		renderPage();

		expect(await screen.findByText("Sin enlaces")).toBeInTheDocument();
	});
});
