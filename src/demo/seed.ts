import { dueDateToEpochMs, epochMsToDueDate } from "@shared/dates";
import { noteTitle } from "@shared/notes";
import { DEFAULT_QUIET_HOURS } from "@shared/recurrence";
import type { DemoLink, DemoNote, DemoReminder, DemoState, DemoTask } from "./store";

/**
 * The example data of the demo (add-demo-mode design.md D3), dated from `now`
 * so Hoy always opens full: overdue, due today, reminders in the next hours,
 * pinned notes. All of it is fictional (AGENTS.md §6.5).
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** 00:00 in `tz` of the day `days` away from `now`, as the Worker stores `due_at`. */
function dayAt(now: number, days: number, tz: string): number {
	const date = epochMsToDueDate(now + days * DAY, tz);
	return dueDateToEpochMs(date ?? "", tz) ?? now;
}

export function seedState(now: number, tz: string): DemoState {
	let order = 0;
	const task = (fields: Partial<DemoTask> & Pick<DemoTask, "title">): DemoTask => {
		// A different instant each, so the order of creation is stable.
		const created = now - 7 * DAY + order++ * HOUR;
		return {
			id: crypto.randomUUID(),
			notes: null,
			status: "todo",
			priority: "medium",
			due_at: null,
			completed_at: null,
			created_at: created,
			updated_at: created,
			...fields,
		};
	};

	const dni = task({
		title: "Renovar el DNI",
		notes: "Pedir cita previa en la web y llevar una foto reciente.",
		priority: "high",
		due_at: dayAt(now, -2, tz),
	});
	const bread = task({ title: "Comprar pan y fruta", due_at: dayAt(now, 0, tz) });
	const garage = task({
		title: "Llamar al taller por la ITV",
		due_at: dayAt(now, 0, tz),
		priority: "high",
	});
	const water = task({ title: "Regar las plantas" });
	const tasks: DemoTask[] = [
		dni,
		bread,
		garage,
		water,
		task({ title: "Preparar la presentación del viernes", due_at: dayAt(now, 3, tz) }),
		task({ title: "Pagar la cuota del gimnasio", due_at: dayAt(now, 5, tz), priority: "low" }),
		task({ title: "Revisar el seguro del coche", due_at: dayAt(now, 12, tz) }),
		task({ title: "Leer el capítulo 4 del libro" }),
		task({
			title: "Enviar la factura de noviembre",
			status: "done",
			completed_at: now - DAY,
			due_at: dayAt(now, -1, tz),
		}),
	];

	const reminder = (
		taskId: string,
		at: number,
		repeat?: { every: number; unit: "hours" | "days" },
	): DemoReminder => ({
		id: crypto.randomUUID(),
		task_id: taskId,
		remind_at: at,
		channel: "telegram",
		status: "pending",
		attempts: 0,
		last_error: null,
		sent_at: null,
		created_at: now - DAY,
		repeat_every: repeat?.every ?? null,
		repeat_unit: repeat?.unit ?? null,
	});
	// On the half hour, like a person would set them, not at 18:37.
	const soon = Math.ceil(now / (HOUR / 2)) * (HOUR / 2);
	const reminders = [
		reminder(garage.id, soon + 2 * HOUR),
		reminder(water.id, soon + 5 * HOUR, { every: 2, unit: "days" }),
		reminder(dni.id, soon + 26 * HOUR),
	];

	const note = (content: string, pinned: boolean, ago: number): DemoNote => ({
		id: crypto.randomUUID(),
		title: noteTitle(content),
		content,
		pinned,
		created_at: now - ago,
		updated_at: now - ago,
	});
	const notes = [
		note(
			"Lista de la compra\n\n- Pan\n- Fruta de temporada\n- **Café** (el de siempre)\n- Detergente",
			true,
			2 * HOUR,
		),
		note(
			"Ideas para el blog\n\n1. Cómo monto Nexus en el plan gratuito de Cloudflare\n2. Mobile-first de verdad: diseñar a 360 px\n3. Specs antes que código con OpenSpec",
			true,
			DAY,
		),
		note(
			"Libros recomendados\n\n- *El infinito en un junco*\n- *Patria*\n- Uno de ciencia ficción que me dijo Marta",
			false,
			3 * DAY,
		),
		note(
			"Recetas pendientes\n\n- Lentejas con verduras\n- *Pisto* manchego\n- Bizcocho de yogur",
			false,
			6 * DAY,
		),
	];

	// Public sites that exist, so a tap in the demo opens something real.
	const link = (
		url: string,
		title: string | null,
		group: string | null,
		position: number,
	): DemoLink => ({
		id: crypto.randomUUID(),
		url,
		title,
		group,
		position,
		created_at: now - 10 * DAY,
		updated_at: now - 10 * DAY,
	});
	const links = [
		link("https://github.com/juanmazh/nexus", "Código de Nexus", "Proyectos", 0),
		link("https://developers.cloudflare.com/workers/", "Docs de Workers", "Proyectos", 1),
		link("https://www.aemet.es/", "El tiempo", null, 2),
		link("https://www.rtve.es/noticias/", "Noticias", null, 3),
	];

	return { tasks, reminders, notes, links, quiet: { ...DEFAULT_QUIET_HOURS } };
}
