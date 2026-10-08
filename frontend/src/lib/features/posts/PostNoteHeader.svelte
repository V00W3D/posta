<!--
TYPE: Functional
ROLE: Cabecera de la tarjeta PostNote (autor, fecha, sello y menús).
RESPONSIBILITY: Menú del autor + menú «···» con copiar/enlace/guardar/reportar/editar.
MAIN OPERATION: Ninguna propia; todo sale por callbacks del padre.
-->
<script lang="ts">
	import Menu, { type ItemMenu } from '$lib/design-system/primitives/Menu.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { shareUrl, copiarAlPortapapeles } from '$lib/features/posts/share';
	import { verboResolver, byExpiring } from '$lib/domain/post';
	import { safeFullDate, cardDate } from '$lib/utils/format';
	import type { Post } from '$lib/domain/post';

	type Props = {
		post: Post;
		size?: 'mini' | 'tarjeta' | 'completo';
		saved?: boolean;
		isMine?: boolean;
		resolveLabel?: string;
		disponible?: boolean;
		mostrarDisponible?: boolean;
		onAuthor?: () => void;
		onMute?: () => void;
		onSave?: () => void;
		onShare?: () => void;
		onReport?: () => void;
		onEdit?: () => void;
		onDelete?: () => void;
		onResolve?: () => void;
		onToggleDisponible?: () => void;
		onDetail?: () => void;
		activeKeyDetail?: { kind: string; text: string } | null;
	};

	let {
		post,
		size = 'tarjeta',
		saved = false,
		isMine = false,
		resolveLabel,
		disponible = true,
		mostrarDisponible = false,
		onAuthor,
		onMute,
		onSave,
		onShare,
		onReport,
		onEdit,
		onDelete,
		onResolve,
		onToggleDisponible,
		onDetail,
		activeKeyDetail = null
	}: Props = $props();

	let screenReaderDate = $derived(safeFullDate(post.created_at));
	let placeInAuthor = $derived(
		(post.lugar ?? post.author_vive_en)
			? activeKeyDetail?.kind === 'lugar'
				? null
				: (post.lugar ?? post.author_vive_en)
			: null
	);
	let cardDateText = $derived(cardDate(post.created_at));
	// Propósito: ítems del menú «…» con icono (D-33); copiar enlace siempre.
	// Qué falla si: sin portapapeles (fallback en el helper). Efecto: toast.
	const copiarEnlace = async (): Promise<void> => {
		const ok = await copiarAlPortapapeles(shareUrl(post.id));
		toast.show(ok ? 'success' : 'error', ok ? 'Enlace copiado' : 'No se pudo copiar');
	};
	let itemsMenu: ItemMenu[] = $derived(
		(
			[
				{
					label: 'Ver detalle',
					icon: 'Eye' as const,
					action: () => {
						onDetail?.();
					}
				},
				onSave
					? {
							label: saved ? 'Quitar de guardados' : 'Guardar',
							icon: 'Bookmark' as const,
							action: () => onSave?.()
						}
					: null,
				{ label: 'Copiar enlace', icon: 'Link2' as const, action: () => void copiarEnlace() },
				onShare ? { label: 'Compartir', icon: 'Share2' as const, action: () => onShare?.() } : null,
				onReport ? { label: 'Reportar', icon: 'Flag' as const, action: () => onReport?.() } : null,
				!isMine && onMute
					? {
							label: `Silenciar a @${post.author_username}`,
							icon: 'EyeOff' as const,
							action: () => onMute?.()
						}
					: null,
				isMine && onEdit
					? { label: 'Editar', icon: 'Pencil' as const, action: () => onEdit?.() }
					: null,
				isMine && onResolve && resolveLabel
					? { label: resolveLabel, icon: 'CircleCheck' as const, action: () => onResolve?.() }
					: null,
				mostrarDisponible && onToggleDisponible
					? {
							label: disponible ? 'Disponible (sí)' : 'Disponible (no)',
							icon: disponible ? ('CircleCheck' as const) : ('Circle' as const),
							action: () => onToggleDisponible?.()
						}
					: null,
				isMine && onDelete
					? { label: 'Borrar', icon: 'Trash' as const, danger: true, action: () => onDelete?.() }
					: null
			] as (ItemMenu | null)[]
		).filter((x): x is ItemMenu => x !== null)
	);

	let sello = $derived(
		post.resolved
			? verboResolver(post.categoria).toUpperCase()
			: byExpiring(post)
				? 'VENCE EN 3 DÍAS'
				: null
	);

	const parar = (e: Event): void => {
		e.stopPropagation();
	};
</script>

			<div class="fila-ac-ad cabecera">
				<div class="cab-zona cab-zona-autor" data-zona="autor">
					<button
						type="button"
						class="bi-autor cabecera-autor"
						onclick={(e) => {
							parar(e);
							onAuthor?.();
						}}
						aria-label={`Ver perfil de ${post.author_username}`}
					>
						<span class="bi-avatar" data-ui="avatar" aria-hidden="true"
							>{(post.author_username ?? '?').slice(0, 1).toUpperCase()}</span
						>
						<span class="cabecera-usuario" data-ui="usuario"
							>@{post.author_username}{placeInAuthor ? ` · ${placeInAuthor}` : ''}</span
						>
					</button>
				</div>
				<span class="cab-zona cab-zona-iconos ad-estado" data-zona="iconos" data-ui="iconos">
					{#if size !== 'mini'}
						
					{/if}
					{#if sello}
						<span class="sello dis07-sello">{sello}</span>
					{/if}
				</span>
				<time
					class="cab-zona cab-zona-fecha cabecera-fecha"
					data-zona="fecha"
					data-ui="fecha"
					datetime={post.created_at}
					title={screenReaderDate ?? undefined}
					>{cardDateText}{#if screenReaderDate}<span class="sr-only">
							({screenReaderDate})</span
						>{/if}</time
				>
				<span class="cab-zona cab-zona-mas" data-zona="mas" data-ui="mas">
					{#if size !== 'mini'}
						<Menu buttonLabel="Opciones de la posta" items={itemsMenu} />
					{/if}
				</span>
			</div>

<style>
	.cabecera {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		max-width: 100%;
		min-height: var(--toque-min);
		flex-wrap: wrap;
		/* Sin overflow: los menús absolutos deben salir del encabezado. */
	}
	.cab-zona {
		min-width: 0;
		flex: none;
	}
	.cab-zona-autor {
		flex: 1 1 auto;
		display: flex;
		min-width: 0;
		max-width: 100%;
	}
	.cab-zona-fecha {
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cab-zona-iconos {
		flex: 1 1 auto;
		display: flex;
		justify-content: center;
		min-width: 0;
	}
	.cab-zona-mas {
		flex: none;
	}
	.cabecera-autor {
		flex: 0 1 auto;
		width: fit-content;
		max-width: 100%;
		justify-content: flex-start;
		overflow: hidden;
	}
	.ad-estado {
		flex: none;
	}
	.cabecera-usuario {
		flex: none;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cabecera-fecha {
		flex: none;
		font-size: var(--font-caption);
		color: var(--color-ink-600);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	/* Encabezado: solo sello y menú, alineados a la derecha. */
	.ad-espacio {
		flex: 1;
	}
	.fila-ac-ad {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		min-width: 0;
	}
	.ad-estado {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.4rem;
	}
	.sello {
		display: inline-block;
		transform: rotate(6deg);
		border: 2px solid var(--color-success-deep);
		color: var(--color-success-deep);
		font-size: var(--font-caption);
		font-weight: 700;
		padding: 0.1rem 0.4rem;
	}
	.bi-autor {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--font-caption);
		min-width: 0;
		min-height: var(--toque-min);
		padding-block: 0.5rem;
	}
	.bi-avatar {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border-radius: var(--radius-full);
		background: var(--color-ink-300);
		font-weight: 700;
	}</style>
