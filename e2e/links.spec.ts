import {
	expect,
	expectNoHorizontalScroll,
	expectTactileTargets,
	gotoRoute,
	stubLink,
	test,
} from "./fixtures";

/**
 * Quick links with a real layout, in both viewports, against the in-memory
 * stub (add-quick-links): paste an address, name it, reorder, open it in a new
 * tab, delete it, and see the row on Hoy without a sideways page scroll.
 */

test.describe("quick links", () => {
	test("reaches Enlaces from Más and keeps Más as the active section", async ({ page }) => {
		await gotoRoute(page, "/more");
		await page.getByRole("link", { name: "Enlaces" }).click();

		await expect(page.getByRole("heading", { level: 1, name: "Enlaces" })).toBeVisible();
		await expect(page).toHaveURL(/\/more\/links$/);
		const nav = page.getByRole("navigation", { name: "Secciones" });
		await expect(nav.getByRole("link", { name: "Más" })).toHaveAttribute("aria-current", "page");
	});

	test("pastes an address, names it and sees it on Hoy", async ({ page, links }) => {
		await gotoRoute(page, "/more/links");
		await expect(page.getByText("Sin enlaces")).toBeVisible();

		const bar = page.getByRole("textbox", { name: "Añadir algo" });
		await expect(bar).toHaveAttribute("placeholder", "Pega una dirección…");
		await bar.fill("www.ejemplo.com/panel");
		await page.getByRole("button", { name: "Guardar" }).click();

		const url = page.getByLabel("Dirección");
		await expect(url).toHaveValue("https://www.ejemplo.com/panel");
		await page.getByLabel("Título").fill("Panel");
		await page.getByLabel("Grupo").fill("Trabajo");
		await page.getByRole("button", { name: "Guardar enlace" }).click();

		await expect(page.getByRole("heading", { level: 2, name: "Trabajo" })).toBeVisible();
		expect(links[0]).toMatchObject({ title: "Panel", group: "Trabajo" });

		await page
			.getByRole("navigation", { name: "Secciones" })
			.getByRole("link", { name: "Hoy" })
			.click();
		const row = page.getByRole("list", { name: "Enlaces" });
		await expect(row.getByRole("link", { name: /Panel/ })).toHaveAttribute(
			"href",
			"https://www.ejemplo.com/panel",
		);
	});

	test("refuses an address that is not the web and gives the text back", async ({
		page,
		links,
	}) => {
		await gotoRoute(page, "/more/links");

		const bar = page.getByRole("textbox", { name: "Añadir algo" });
		await bar.fill("javascript:alert(1)");
		await page.getByRole("button", { name: "Guardar" }).click();

		await expect(
			page.getByText("Solo se pueden guardar direcciones web (http o https)."),
		).toBeVisible();
		await expect(bar).toHaveValue("javascript:alert(1)");
		expect(links).toHaveLength(0);
	});

	test("moves a link and keeps the order after a reload", async ({ page, links }) => {
		links.push(
			stubLink("https://a.example/", { title: "Primero", position: 0 }),
			stubLink("https://b.example/", { title: "Segundo", position: 1 }),
		);
		await gotoRoute(page, "/more/links");

		await expect(page.getByRole("button", { name: "Subir Primero" })).toBeDisabled();
		await page.getByRole("button", { name: "Subir Segundo" }).click();

		const rows = page.locator("[data-slot='link-row'] a");
		await expect(rows.first()).toContainText("Segundo");
		await page.reload();
		await expect(rows.first()).toContainText("Segundo");
		await expectTactileTargets(page.locator("[data-slot='link-row'] button"));
	});

	test("opens a link in a new tab without access to Nexus", async ({ page, links }) => {
		links.push(stubLink("https://a.example/", { title: "Primero" }));
		await gotoRoute(page, "/more/links");

		const link = page.getByRole("link", { name: /Primero/ });
		await expect(link).toHaveAttribute("target", "_blank");
		await expect(link).toHaveAttribute("rel", "noopener noreferrer");
	});

	test("deletes a link after confirming", async ({ page, links }) => {
		links.push(stubLink("https://a.example/", { title: "Primero" }));
		await gotoRoute(page, "/more/links");

		await page.getByRole("button", { name: "Editar Primero" }).click();
		await page.getByRole("button", { name: "Borrar", exact: true }).click();
		await page.getByRole("button", { name: "Borrar enlace" }).click();

		await expect(page.getByText("Sin enlaces")).toBeVisible();
		expect(links).toHaveLength(0);
	});

	test("fits many links on Hoy without a sideways page scroll", async ({ page, links }) => {
		for (let index = 0; index < 12; index++) {
			links.push(
				stubLink(`https://sitio-${index}.example/`, {
					title: `Sitio número ${index}`,
					position: index,
				}),
			);
		}
		await gotoRoute(page, "/");

		await expect(page.getByRole("list", { name: "Enlaces" }).getByRole("link")).toHaveCount(12);
		await expectNoHorizontalScroll(page);
		await expectTactileTargets(
			page.getByRole("list", { name: "Enlaces" }).getByRole("link").first(),
		);
	});
});
