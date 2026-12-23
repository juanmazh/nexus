import { expect, type Page, test } from "@playwright/test";
import { expectNoHorizontalScroll, expectTactileTargets } from "./fixtures";

/**
 * The public demo (add-demo-mode), against `dist/demo` in both viewports. No
 * stub here: the demo answers its own API in memory, and the first thing this
 * suite checks is that no request for `/api` ever leaves the page.
 */

/** Every request for `/api` that reached the network. */
function watchApiRequests(page: Page): string[] {
	const seen: string[] = [];
	page.on("request", (request) => {
		if (new URL(request.url()).pathname.startsWith("/api")) {
			seen.push(request.url());
		}
	});
	return seen;
}

async function openDemo(page: Page, path = "/") {
	await page.goto(path);
	await expect(page.locator("[data-slot='demo-banner']")).toBeVisible();
}

test.describe("demo", () => {
	test("opens Hoy full of example data, says it is a demo and makes no API request", async ({
		page,
	}) => {
		const api = watchApiRequests(page);
		await openDemo(page);

		await expect(page.locator("[data-slot='demo-banner']")).toContainText("Modo demo");
		const headings = page.locator("[data-slot='today-block'] h2");
		await expect(headings).toHaveText([
			/^Enlaces/,
			/^Vencidas/,
			/^Hoy/,
			/^Próximos avisos/,
			/^Notas fijadas/,
		]);
		await expect(page.locator("[data-slot='capture-bar']").first()).toBeVisible();
		await expectNoHorizontalScroll(page);
		await expectTactileTargets(page.getByRole("link", { name: "Ver el código" }));

		await page.getByRole("link", { name: "Tareas" }).first().click();
		await expect(page.getByRole("button", { name: /^Completar / }).first()).toBeVisible();
		await page.getByRole("link", { name: "Notas" }).first().click();
		await expect(page.getByText("Lista de la compra")).toBeVisible();

		expect(api).toEqual([]);
	});

	test("creates and completes a task, keeps it after a reload and resets from Más", async ({
		page,
		isMobile,
	}) => {
		const api = watchApiRequests(page);
		await openDemo(page, "/tasks");

		const input = page.locator("[data-slot='capture-bar'] input");
		await input.fill("Probar la demo");
		await input.press("Enter");
		// The detail of the new task opens, as in the app.
		const overlay = page.locator(
			isMobile ? "[data-slot='drawer-popup']" : "[data-slot='dialog-content']",
		);
		await expect(overlay.getByLabel("Título")).toHaveValue("Probar la demo");
		await page.keyboard.press("Escape");
		await expect(overlay).toHaveCount(0);

		await page.getByRole("button", { name: "Completar Probar la demo" }).click();
		await expect(page.getByRole("button", { name: "Completar Probar la demo" })).toHaveCount(0);
		// The row moves at once (optimistic); the demo's API answers 150 ms later,
		// and that answer is what is saved.
		await expect
			.poll(() =>
				page.evaluate(() => {
					const saved = JSON.parse(sessionStorage.getItem("nexus:demo") ?? "{}");
					return saved.tasks?.find((t: { title: string }) => t.title === "Probar la demo")?.status;
				}),
			)
			.toBe("done");

		await page.reload();
		await page.getByRole("button", { name: /^Hechas/ }).click();
		await expect(page.getByRole("button", { name: "Deshacer Probar la demo" })).toBeVisible();

		await page.getByRole("link", { name: "Más" }).first().click();
		await page.getByRole("button", { name: "Reiniciar demo" }).click();
		await page.getByRole("link", { name: "Tareas" }).first().click();
		await page.getByRole("button", { name: /^Hechas/ }).click();
		await expect(page.getByRole("button", { name: "Deshacer Probar la demo" })).toHaveCount(0);

		expect(api).toEqual([]);
	});

	test("shows the real validation message", async ({ page, isMobile }) => {
		await openDemo(page, "/tasks");
		await page.getByRole("button", { name: /^Renovar el DNI/ }).click();

		const overlay = page.locator(
			isMobile ? "[data-slot='drawer-popup']" : "[data-slot='dialog-content']",
		);
		await overlay.getByLabel("Título").fill("   ");
		await overlay.getByRole("button", { name: "Guardar tarea" }).click();

		await expect(overlay.getByText(/título/i).last()).toBeVisible();
		await expect(overlay).toBeVisible();
	});
});
