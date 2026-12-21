import { REPO_URL } from "@/lib/demo";

/**
 * The one line that says this is the public demo (add-demo-mode design.md D5),
 * on every screen and above everything else in the column, so nobody takes the
 * example data for someone's real tasks. Only mounted when `IS_DEMO`.
 *
 * Neutral on purpose: the olive accent is kept for the "now" marker alone
 * (docs/DESIGN.md §5).
 */
export function DemoBanner() {
	return (
		<div
			data-slot="demo-banner"
			className="flex shrink-0 items-center justify-center gap-2 border-b border-border bg-muted px-4 pt-[env(safe-area-inset-top)] text-sm text-foreground"
		>
			<p className="min-w-0 truncate py-1.5">
				<span className="font-medium">Modo demo</span> · datos de ejemplo
			</p>
			<a
				href={REPO_URL}
				target="_blank"
				rel="noopener noreferrer"
				className="inline-flex min-h-11 shrink-0 items-center font-medium underline underline-offset-2"
			>
				Ver el código
			</a>
		</div>
	);
}
