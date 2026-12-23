import { groupLinks, linkDomain, linkLabel } from "@shared/link-url";
import { ChevronDownIcon, ChevronUpIcon, PencilIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ViewHeader } from "@/app/layout/view-header";
import { EmptyState } from "@/components/empty-state";
import { SkeletonList } from "@/components/skeleton";
import type { QuickLink } from "./api";
import { LinkAvatar } from "./link-avatar";
import { LinkDialog } from "./link-dialog";
import { moveItem, useLinks, useMoveLink } from "./use-links";

/** What the capture bar leaves in the location to open the link it just created. */
export type LinksPageState = { open?: string };

const iconButton =
	"inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-muted disabled:opacity-30";

/**
 * Enlaces (add-quick-links): the links in groups, each one opening in a new
 * tab, with its place changed one step at a time. The order is global; a link
 * moves inside its group, which is where the person sees it.
 */
export function LinksPage() {
	const links = useLinks();
	const move = useMoveLink();
	const location = useLocation();
	const navigate = useNavigate();
	const [editingId, setEditingId] = useState<string | null>(null);

	// Opened by the capture bar: take the id and clear it, so going back does not reopen it.
	const openId = (location.state as LinksPageState | null)?.open;
	useEffect(() => {
		if (openId) {
			setEditingId(openId);
			navigate(location.pathname, { replace: true, state: null });
		}
	}, [openId, navigate, location.pathname]);

	const groups = groupLinks(links.data ?? []);
	// The order as the person sees it: what Subir and Bajar act on.
	const shown = groups.flatMap((group) => group.links);
	const editing = shown.find((link) => link.id === editingId) ?? null;
	const groupNames = groups.flatMap((group) => (group.group === null ? [] : [group.group]));

	const shift = (link: QuickLink, step: -1 | 1) => {
		const from = shown.indexOf(link);
		move.mutate(moveItem(shown, from, from + step));
	};

	return (
		<>
			<ViewHeader title="Enlaces" subtitle="Las webs que abres a menudo" />

			{links.isPending ? (
				<div role="status" aria-live="polite" className="pt-4">
					<span className="sr-only">Cargando los enlaces…</span>
					<SkeletonList rows={3} />
				</div>
			) : null}

			{links.isError ? (
				<div role="alert" className="flex flex-col items-start gap-3 px-4 py-6">
					<p className="font-medium text-destructive">No se han podido cargar los enlaces.</p>
					<button
						type="button"
						onClick={() => void links.refetch()}
						className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-base font-medium text-foreground"
					>
						Reintentar
					</button>
				</div>
			) : null}

			{links.isSuccess && shown.length === 0 ? (
				<EmptyState
					title="Sin enlaces"
					description="Pega una dirección en la barra de captura y aparecerá aquí y en Hoy, lista para abrirla con un toque."
				/>
			) : null}

			{groups.map(({ group, links: list }, groupIndex) => {
				const headingId = `enlaces-grupo-${groupIndex}`;
				// Only links without a group: no heading to name them by.
				const untitled = group === null && groups.length === 1;
				return (
					<section
						key={group ?? ""}
						aria-labelledby={untitled ? undefined : headingId}
						aria-label={untitled ? "Enlaces" : undefined}
						className="pt-4"
					>
						{untitled ? null : (
							<h2
								id={headingId}
								className="px-4 pb-1 text-xs font-medium tracking-wide text-muted-foreground"
							>
								{group ?? "Sin grupo"}
							</h2>
						)}
						<ul>
							{list.map((link, index) => {
								const label = linkLabel(link);
								return (
									<li
										key={link.id}
										data-slot="link-row"
										className="flex min-w-0 items-center gap-1 border-b border-border pr-2 last:border-b-0"
									>
										<a
											href={link.url}
											target="_blank"
											rel="noopener noreferrer"
											className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2 active:bg-muted"
										>
											<LinkAvatar link={link} />
											<span className="flex min-w-0 flex-col">
												<span className="truncate font-medium text-foreground">{label}</span>
												<span className="truncate text-sm text-muted-foreground">
													{linkDomain(link.url)}
												</span>
											</span>
										</a>
										<button
											type="button"
											className={iconButton}
											disabled={index === 0}
											onClick={() => shift(link, -1)}
										>
											<ChevronUpIcon aria-hidden="true" className="size-5" />
											<span className="sr-only">Subir {label}</span>
										</button>
										<button
											type="button"
											className={iconButton}
											disabled={index === list.length - 1}
											onClick={() => shift(link, 1)}
										>
											<ChevronDownIcon aria-hidden="true" className="size-5" />
											<span className="sr-only">Bajar {label}</span>
										</button>
										<button
											type="button"
											className={iconButton}
											onClick={() => setEditingId(link.id)}
										>
											<PencilIcon aria-hidden="true" className="size-5" />
											<span className="sr-only">Editar {label}</span>
										</button>
									</li>
								);
							})}
						</ul>
					</section>
				);
			})}

			<LinkDialog link={editing} groups={groupNames} onClose={() => setEditingId(null)} />
		</>
	);
}
