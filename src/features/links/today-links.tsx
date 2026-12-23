import { groupLinks, linkLabel } from "@shared/link-url";
import { Link } from "react-router";
import type { QuickLink } from "./api";
import { LinkAvatar } from "./link-avatar";

/**
 * The links at the top of Hoy (add-quick-links): one compact row, in the same
 * order as Enlaces, that scrolls sideways inside itself when they do not fit,
 * never the page. Each one opens in a new tab.
 */
export function TodayLinks({ links }: { links: QuickLink[] }) {
	const ordered = groupLinks(links).flatMap((group) => group.links);
	return (
		<section aria-labelledby="hoy-enlaces" className="pt-4" data-slot="today-block">
			<div className="flex items-center justify-between px-4 pb-1">
				<h2 id="hoy-enlaces" className="text-xs font-medium tracking-wide text-muted-foreground">
					Enlaces · {ordered.length}
				</h2>
				<Link
					to="/more/links"
					className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground"
				>
					Gestionar
				</Link>
			</div>
			<ul
				aria-label="Enlaces"
				data-slot="today-links"
				className="flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:thin]"
			>
				{ordered.map((link) => (
					<li key={link.id} className="shrink-0">
						<a
							href={link.url}
							target="_blank"
							rel="noopener noreferrer"
							className="flex min-h-11 max-w-[12rem] items-center gap-2 rounded-full border border-border py-1.5 pr-4 pl-1.5 active:bg-muted"
						>
							<LinkAvatar link={link} className="size-7 text-xs" />
							<span className="truncate text-sm font-medium text-foreground">
								{linkLabel(link)}
							</span>
						</a>
					</li>
				))}
			</ul>
		</section>
	);
}
