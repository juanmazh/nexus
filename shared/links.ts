import { z } from "zod";
import {
	INVALID_URL,
	LINK_GROUP_MAX,
	LINK_LIST_LIMIT,
	LINK_TITLE_MAX,
	normalizeLinkUrl,
} from "./link-url";

export {
	groupLinks,
	LINK_GROUP_MAX,
	LINK_LIST_LIMIT,
	LINK_TITLE_MAX,
	LINK_URL_MAX,
	linkDomain,
	linkLabel,
	normalizeLinkUrl,
	type UrlCheck,
} from "./link-url";

/**
 * The schemas of the quick links shared by the Worker and the SPA
 * (add-quick-links). The rules without zod live in `link-url.ts` and are
 * re-exported here, so the Worker imports everything from one place.
 */

/** Blank means "none": an empty title or group is stored as `null`. */
function optionalText(max: number, tooLong: string) {
	return z
		.string()
		.trim()
		.max(max, tooLong)
		.nullable()
		.transform((value) => (value === null || value === "" ? null : value));
}

const urlSchema = z.string({ error: INVALID_URL }).transform((value, ctx) => {
	const result = normalizeLinkUrl(value);
	if (!result.ok) {
		ctx.addIssue({ code: "custom", message: result.message });
		return z.NEVER;
	}
	return result.url;
});

const titleSchema = optionalText(
	LINK_TITLE_MAX,
	`El título no puede pasar de ${LINK_TITLE_MAX} caracteres.`,
);
const groupSchema = optionalText(
	LINK_GROUP_MAX,
	`El grupo no puede pasar de ${LINK_GROUP_MAX} caracteres.`,
);

export const createLinkSchema = z.strictObject({
	url: urlSchema,
	title: titleSchema.optional(),
	group: groupSchema.optional(),
});

export const updateLinkSchema = z
	.strictObject({
		url: urlSchema.optional(),
		title: titleSchema.optional(),
		group: groupSchema.optional(),
	})
	.refine(
		(patch) => patch.url !== undefined || patch.title !== undefined || patch.group !== undefined,
		"Indica qué cambiar del enlace.",
	);

export const reorderLinksSchema = z.strictObject({
	ids: z
		.array(z.uuid("Ese identificador de enlace no es válido."), {
			error: "Indica el orden de los enlaces.",
		})
		.max(LINK_LIST_LIMIT, "Hay demasiados enlaces en ese orden.")
		.refine((ids) => new Set(ids).size === ids.length, "Un enlace aparece dos veces en el orden."),
});

export const linkIdParamSchema = z.strictObject({
	id: z.uuid("Ese identificador de enlace no es válido."),
});

export type CreateLinkInput = z.infer<typeof createLinkSchema>;
export type UpdateLinkInput = z.infer<typeof updateLinkSchema>;
