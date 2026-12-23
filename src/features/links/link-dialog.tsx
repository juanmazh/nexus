import { LINK_GROUP_MAX, LINK_TITLE_MAX, normalizeLinkUrl } from "@shared/links";
import { useEffect, useId, useState } from "react";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import type { QuickLink } from "./api";
import { useDeleteLink, useUpdateLink } from "./use-links";

const fieldClass =
	"min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";
const buttonClass =
	"inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-base font-medium";

/** The detail of a link: its address, its title and its group, and deleting it. */
export function LinkDialog({
	link,
	groups,
	onClose,
}: {
	link: QuickLink | null;
	/** The groups already in use, offered as suggestions. */
	groups: string[];
	onClose: () => void;
}) {
	const id = useId();
	const update = useUpdateLink();
	const remove = useDeleteLink();
	const [url, setUrl] = useState("");
	const [title, setTitle] = useState("");
	const [group, setGroup] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [confirmingDelete, setConfirmingDelete] = useState(false);

	// A different link, a fresh form; a refetch of the same one does not wipe what is being typed.
	// biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the id on purpose
	useEffect(() => {
		setUrl(link?.url ?? "");
		setTitle(link?.title ?? "");
		setGroup(link?.group ?? "");
		setError(null);
		setConfirmingDelete(false);
	}, [link?.id]);

	const save = () => {
		if (!link) {
			return;
		}
		const checked = normalizeLinkUrl(url);
		if (!checked.ok) {
			setError(checked.message);
			return;
		}
		update.mutate(
			{ id: link.id, patch: { url: checked.url, title, group } },
			{ onSuccess: onClose, onError: (failure) => setError(failure.message) },
		);
	};

	return (
		<ResponsiveDialog
			open={link !== null}
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Enlace"
			actions={
				<button
					type="submit"
					form={`${id}-form`}
					disabled={update.isPending}
					className={`${buttonClass} w-full bg-primary text-primary-foreground disabled:opacity-50`}
				>
					Guardar enlace
				</button>
			}
		>
			<form
				id={`${id}-form`}
				className="flex flex-col gap-4 px-1 pb-2"
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					save();
				}}
			>
				<div className="flex flex-col gap-1.5">
					<label htmlFor={`${id}-url`} className="text-sm font-medium text-foreground">
						Dirección
					</label>
					<input
						id={`${id}-url`}
						type="url"
						inputMode="url"
						autoComplete="off"
						value={url}
						aria-invalid={error !== null}
						aria-describedby={error ? `${id}-error` : undefined}
						onChange={(event) => {
							setUrl(event.target.value);
							setError(null);
						}}
						className={fieldClass}
					/>
					{error ? (
						<p id={`${id}-error`} role="alert" className="text-sm text-destructive">
							{error}
						</p>
					) : null}
				</div>

				<div className="flex flex-col gap-1.5">
					<label htmlFor={`${id}-title`} className="text-sm font-medium text-foreground">
						Título
					</label>
					<input
						id={`${id}-title`}
						type="text"
						autoComplete="off"
						maxLength={LINK_TITLE_MAX}
						placeholder="Si lo dejas vacío, se usa el dominio"
						value={title}
						onChange={(event) => setTitle(event.target.value)}
						className={fieldClass}
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<label htmlFor={`${id}-group`} className="text-sm font-medium text-foreground">
						Grupo
					</label>
					<input
						id={`${id}-group`}
						type="text"
						autoComplete="off"
						maxLength={LINK_GROUP_MAX}
						list={`${id}-groups`}
						placeholder="Opcional, por ejemplo Trabajo"
						value={group}
						onChange={(event) => setGroup(event.target.value)}
						className={fieldClass}
					/>
					<datalist id={`${id}-groups`}>
						{groups.map((name) => (
							<option key={name} value={name} />
						))}
					</datalist>
				</div>

				{confirmingDelete ? (
					<div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3">
						<p className="text-base text-foreground">¿Borrar este enlace? No se puede deshacer.</p>
						<div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-end">
							<button
								type="button"
								disabled={remove.isPending}
								className={`${buttonClass} border-2 border-destructive text-destructive`}
								onClick={() => {
									if (link) {
										remove.mutate(link.id, { onSuccess: onClose });
									}
								}}
							>
								Borrar enlace
							</button>
							<button
								type="button"
								className={`${buttonClass} border border-border text-foreground`}
								onClick={() => setConfirmingDelete(false)}
							>
								Cancelar
							</button>
						</div>
					</div>
				) : (
					<button
						type="button"
						className={`${buttonClass} self-start px-0 text-destructive`}
						onClick={() => setConfirmingDelete(true)}
					>
						Borrar
					</button>
				)}
			</form>
		</ResponsiveDialog>
	);
}
