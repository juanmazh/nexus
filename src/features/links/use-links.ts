import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/toast-host";
import {
	createLink,
	deleteLink,
	fetchLinks,
	type LinkFields,
	type QuickLink,
	reorderLinks,
	updateLink,
} from "./api";

export const linksKey = ["links"] as const;

function describe(error: unknown) {
	return error instanceof Error ? error.message : undefined;
}

/** Enlaces and Hoy share the key, so moving between them does not repeat the request. */
export function useLinks() {
	return useQuery({ queryKey: linksKey, queryFn: fetchLinks });
}

/** Not optimistic: until the API answers there is no id to open the detail with. */
export function useCreateLink() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (fields: LinkFields) => createLink(fields),
		onSuccess(link) {
			queryClient.setQueryData<QuickLink[]>(linksKey, (list) => [...(list ?? []), link]);
			return queryClient.invalidateQueries({ queryKey: linksKey });
		},
		onError(error) {
			toast.add({ title: "No se ha podido guardar el enlace", description: describe(error) });
		},
	});
}

export function useUpdateLink() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, patch }: { id: string; patch: Partial<LinkFields> }) =>
			updateLink(id, patch),
		onSuccess(link) {
			queryClient.setQueryData<QuickLink[]>(linksKey, (list) =>
				list?.map((item) => (item.id === link.id ? link : item)),
			);
		},
		onError(error) {
			toast.add({ title: "No se ha podido guardar el enlace", description: describe(error) });
		},
	});
}

export function useDeleteLink() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: deleteLink,
		onSuccess(_result, id) {
			queryClient.setQueryData<QuickLink[]>(linksKey, (list) =>
				list?.filter((item) => item.id !== id),
			);
			toast.add({ title: "Enlace borrado" });
		},
		onError(error) {
			toast.add({ title: "No se ha podido borrar el enlace", description: describe(error) });
		},
	});
}

/** `list` with the link at `from` moved to `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
	const next = [...list];
	const [item] = next.splice(from, 1);
	if (item !== undefined) {
		next.splice(to, 0, item);
	}
	return next;
}

/**
 * One place up or down, shown at once and sent as the whole order. A failure
 * puts the previous order back and reloads, because a refused order usually
 * means the list changed on another device.
 */
export function useMoveLink() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (ordered: QuickLink[]) => reorderLinks(ordered.map((link) => link.id)),
		async onMutate(ordered) {
			await queryClient.cancelQueries({ queryKey: linksKey });
			const previous = queryClient.getQueryData<QuickLink[]>(linksKey);
			queryClient.setQueryData(linksKey, ordered);
			return { previous };
		},
		onSuccess(list) {
			queryClient.setQueryData(linksKey, list);
		},
		onError(error, _ordered, context) {
			if (context?.previous) {
				queryClient.setQueryData(linksKey, context.previous);
			}
			toast.add({ title: "No se ha podido cambiar el orden", description: describe(error) });
			return queryClient.invalidateQueries({ queryKey: linksKey });
		},
	});
}
