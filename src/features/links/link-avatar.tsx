import { linkLabel } from "@shared/link-url";
import { cn } from "@/lib/utils";

/**
 * The initial of the link in a circle, instead of its favicon: asking another
 * domain for its icon breaks the CSP (`img-src 'self' data:`) and tells that
 * domain which sites are saved here (add-quick-links).
 */
export function LinkAvatar({
	link,
	className,
}: {
	link: { url: string; title: string | null };
	className?: string;
}) {
	const initial = [...linkLabel(link).trim()][0]?.toLocaleUpperCase("es-ES") ?? "?";
	return (
		<span
			aria-hidden="true"
			className={cn(
				"inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-heading text-sm font-semibold text-foreground",
				className,
			)}
		>
			{initial}
		</span>
	);
}
