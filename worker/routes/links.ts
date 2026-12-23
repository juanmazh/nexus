import {
	createLinkSchema,
	linkIdParamSchema,
	reorderLinksSchema,
	updateLinkSchema,
} from "@shared/links";
import { Hono } from "hono";
import { createDb } from "../db/client";
import { errorBody } from "../middleware/errors";
import { type DataEnv, onlyMethods, validated } from "../middleware/validation";
import * as linkService from "../services/links";

const NOT_FOUND = errorBody("not_found", "Este enlace ya no existe.");
const STALE_ORDER = errorBody(
	"validation_error",
	"El orden no coincide con los enlaces guardados. Recarga e inténtalo de nuevo.",
);

/** `/api/links` (add-quick-links). `/order` is registered before `/:id`. */
export const links = new Hono<DataEnv>()
	.use("/", onlyMethods(["GET", "POST"]))
	.use("/order", onlyMethods(["PUT"]))
	.get("/", async (c) => {
		return c.json(await linkService.listLinks(createDb(c.env)), 200);
	})
	.post("/", validated("json", createLinkSchema), async (c) => {
		return c.json(await linkService.createLink(createDb(c.env), c.req.valid("json")), 201);
	})
	.put("/order", validated("json", reorderLinksSchema), async (c) => {
		const ordered = await linkService.reorderLinks(createDb(c.env), c.req.valid("json").ids);
		return ordered ? c.json(ordered, 200) : c.json(STALE_ORDER, 400);
	})
	.use("/:id", onlyMethods(["PATCH", "DELETE"]))
	.patch(
		"/:id",
		validated("param", linkIdParamSchema),
		validated("json", updateLinkSchema),
		async (c) => {
			const link = await linkService.updateLink(
				createDb(c.env),
				c.req.valid("param").id,
				c.req.valid("json"),
			);
			return link ? c.json(link, 200) : c.json(NOT_FOUND, 404);
		},
	)
	.delete("/:id", validated("param", linkIdParamSchema), async (c) => {
		const deleted = await linkService.deleteLink(createDb(c.env), c.req.valid("param").id);
		return deleted ? c.body(null, 204) : c.json(NOT_FOUND, 404);
	});
