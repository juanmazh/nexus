import { type CreateLinkInput, LINK_LIST_LIMIT, type UpdateLinkInput } from "@shared/links";
import { asc, eq, type InferSelectModel, sql } from "drizzle-orm";
import type { NexusDb } from "../db/client";
import { links } from "../db/schema";

/**
 * The rules of a quick link, with no HTTP (add-quick-links). The URL arrives
 * already normalized by `shared/links.ts`; the order is the `position` column,
 * which `reorderLinks` rewrites whole.
 */

export type Link = InferSelectModel<typeof links>;

export async function listLinks(db: NexusDb): Promise<Link[]> {
	return db
		.select()
		.from(links)
		.orderBy(asc(links.position), asc(links.created_at))
		.limit(LINK_LIST_LIMIT)
		.all();
}

/** A new link goes to the end of the list. */
export async function createLink(
	db: NexusDb,
	input: CreateLinkInput,
	now: number = Date.now(),
): Promise<Link> {
	const [created] = await db
		.insert(links)
		.values({
			id: crypto.randomUUID(),
			url: input.url,
			title: input.title ?? null,
			group: input.group ?? null,
			// One statement, so two links created at once cannot get the same place.
			position: sql`(SELECT COALESCE(MAX(${links.position}), -1) + 1 FROM ${links})`,
			created_at: now,
			updated_at: now,
		})
		.returning();
	if (!created) {
		throw new Error("El enlace no se ha podido crear.");
	}
	return created;
}

export async function updateLink(
	db: NexusDb,
	id: string,
	patch: UpdateLinkInput,
	now: number = Date.now(),
): Promise<Link | null> {
	const [updated] = await db
		.update(links)
		.set({
			...(patch.url === undefined ? {} : { url: patch.url }),
			...(patch.title === undefined ? {} : { title: patch.title }),
			...(patch.group === undefined ? {} : { group: patch.group }),
			updated_at: now,
		})
		.where(eq(links.id, id))
		.returning();
	return updated ?? null;
}

export async function deleteLink(db: NexusDb, id: string): Promise<boolean> {
	const deleted = await db.delete(links).where(eq(links.id, id)).returning({ id: links.id });
	return deleted.length > 0;
}

/**
 * The whole order at once, so moving one link never leaves gaps or ties. It
 * has to name exactly the links that exist: an order made from a stale list
 * (a link deleted on the other device) is refused rather than half applied.
 * Returns the list in its new order, or `null` if the ids do not match.
 */
export async function reorderLinks(db: NexusDb, ids: readonly string[]): Promise<Link[] | null> {
	const current = await db.select({ id: links.id }).from(links).all();
	const known = new Set(current.map((row) => row.id));
	if (ids.length !== known.size || ids.some((id) => !known.has(id))) {
		return null;
	}
	const [first, ...rest] = ids.map((id, position) =>
		db.update(links).set({ position }).where(eq(links.id, id)),
	);
	if (first) {
		await db.batch([first, ...rest]);
	}
	return listLinks(db);
}
