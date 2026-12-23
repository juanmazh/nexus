import type { InferResponseType } from "hono/client";
import { client } from "@/lib/api";
import { failure } from "@/lib/api-error";

/** One function per endpoint over the typed RPC client (ADR-007). */

type ListCall = typeof client.api.links.$get;

export type QuickLink = InferResponseType<ListCall, 200>[number];

export type LinkFields = { url: string; title?: string | null; group?: string | null };

export async function fetchLinks(): Promise<QuickLink[]> {
	const response = await client.api.links.$get();
	if (!response.ok) {
		throw await failure(response);
	}
	return response.json();
}

export async function createLink(fields: LinkFields): Promise<QuickLink> {
	const response = await client.api.links.$post({ json: fields });
	if (!response.ok) {
		throw await failure(response);
	}
	return response.json();
}

export async function updateLink(id: string, patch: Partial<LinkFields>): Promise<QuickLink> {
	const response = await client.api.links[":id"].$patch({ param: { id }, json: patch });
	if (!response.ok) {
		throw await failure(response);
	}
	return response.json();
}

export async function deleteLink(id: string): Promise<void> {
	const response = await client.api.links[":id"].$delete({ param: { id } });
	if (!response.ok) {
		throw await failure(response);
	}
}

export async function reorderLinks(ids: string[]): Promise<QuickLink[]> {
	const response = await client.api.links.order.$put({ json: { ids } });
	if (!response.ok) {
		throw await failure(response);
	}
	return response.json();
}
