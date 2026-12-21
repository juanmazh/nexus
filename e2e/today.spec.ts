import {
	expect,
	expectNoHorizontalScroll,
	expectTactileTargets,
	gotoRoute,
	stubNote,
	stubReminder,
	stubTask,
	test,
} from "./fixtures";

/**
 * Hoy as a summary of the day (add-home-dashboard), in both viewports, over the
 * in-memory stub of `fixtures.ts`.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

test.describe("today", () => {
	test("shows what is due, what is going to ring and what is pinned", async ({
		page,
		tasks,
		reminders,
		notes,
	}) => {
		const now = Date.now();
		tasks.push(
			stubTask({ title: "Renovar el DNI", due_at: now - 3 * DAY }),
			stubTask({ title: "Comprar pan", due_at: now }),
		);
		const call = stubTask({ title: "Llamar al taller" });
		tasks.push(call);
		reminders.push(stubReminder(call.id, now + 3 * HOUR));
		notes.push(stubNote("Ideas para el blog", { pinned: true }), stubNote("Sin fijar"));

		await gotoRoute(page, "/");

		const headings = page.locator("[data-slot='today-block'] h2");
		await expect(headings).toHaveText([
			"Vencidas · 1",
			"Hoy · 1",
			"Próximos avisos · 1",
			"Notas fijadas · 1",
		]);
		await expect(page.getByText("Nada pendiente para hoy")).toHaveCount(0);
		await expect(page.getByText("Sin fijar")).toHaveCount(0);

		await expectNoHorizontalScroll(page);
		await expectTactileTargets(page.getByRole("button", { name: /^Completar / }));
		await expectTactileTargets(page.getByRole("link", { name: "Ideas para el blog" }));

		await page.getByRole("link", { name: "Ideas para el blog" }).click();
		await expect(page).toHaveURL(/\/notes\/[^/]+$/);
	});

	test("completes a task from Hoy and takes it out of the summary", async ({ page, tasks }) => {
		tasks.push(stubTask({ title: "Comprar pan", due_at: Date.now() }));
		await gotoRoute(page, "/");

		await page.getByRole("button", { name: "Completar Comprar pan" }).click();

		await expect(page.getByText("Nada pendiente para hoy")).toBeVisible();
		expect(tasks[0]?.status).toBe("done");
	});

	test("keeps the empty state when nothing is due today", async ({ page, tasks }) => {
		tasks.push(stubTask({ title: "La semana que viene", due_at: Date.now() + 7 * DAY }));
		await gotoRoute(page, "/");

		await expect(page.getByRole("heading", { name: "Nada pendiente para hoy" })).toBeVisible();
		await expect(page.getByText("La semana que viene")).toHaveCount(0);
		await expectNoHorizontalScroll(page);
	});
});
