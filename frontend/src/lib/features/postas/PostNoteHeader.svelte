<!--
TYPE: Functional
ROLE: Cabecera de la tarjeta PostNote (autor, fecha, sello y menús).
RESPONSIBILITY: Menú del autor + menú «···» con copiar/enlace/guardar/reportar/editar.
MAIN OPERATION: Ninguna propia; todo sale por callbacks del padre.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import Avatar from '$lib/diseno/primitives/Avatar.svelte';
	import Menu, { type ItemMenu } from '$lib/diseno/primitives/Menu.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import { verboResolver } from '$lib/dominio/post';
	import { downloadPost, descargarPdf } from '$lib/features/postas/download';
	import { safeFullDate, cardDate } from '$lib/utils';
	import type { Post } from '$lib/dominio/post';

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
		onOffer?: () => void;
		activeKeyDetail?: { kind: string; text: string } | null;
		showCollapse?: boolean;
		collapsed?: boolean;
		onToggleCollapse?: () => void;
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
		onOffer,
		activeKeyDetail = null,
		showCollapse = false,
		collapsed = false,
		onToggleCollapse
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
				onShare ? { label: 'Compartir', icon: 'Share2' as const, action: () => onShare?.() } : null,
			onOffer ? { label: 'Ofertar', icon: 'Tag' as const, action: () => onOffer?.() } : null,
			{
				label: 'Exportar',
				icon: 'FileText' as const,
				action: () => {},
				children: [
					{ label: 'JSON', action: () => void downloadPost(post, 'json') },
					{ label: 'CSV', action: () => void downloadPost(post, 'csv') },
					{ label: 'PDF', action: () => void descargarPdf(post.id) },
				]
			},
				!isMine && onReport ? { label: 'Reportar', icon: 'Flag' as const, action: () => onReport?.() } : null,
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
			? verboResolver(post.canal).toUpperCase()
			: null
	);

	const parar = (e: Event): void => {
		e.stopPropagation();
	};
</script>

			<header class="cabecera">
				<button
					type="button"
					class="autor"
					onclick={(e) => {
						parar(e);
						onAuthor?.();
					}}
					aria-label={`Ver perfil de ${post.author_username}`}
				>
					<Avatar username={post.author_username ?? '?'} fotoUrl={post.author_photo_url ?? null} tamano={32} />
					<span class="autor-texto">
						<span class="autor-nombre">@{post.author_username}</span>
						{#if placeInAuthor}<span class="autor-lugar">· {placeInAuthor}</span>{/if}
					</span>
				</button>
				<div class="meta">
					{#if sello}<span class="sello">{sello}</span>{/if}
					<time class="fecha" datetime={post.created_at}
						>{cardDateText}{#if screenReaderDate}<span class="sr-only">
							({screenReaderDate})</span
						>{/if}</time
					>
					{#if size !== 'mini'}
						{#if showCollapse}
							<button
								type="button"
								onclick={(e) => {
									parar(e);
									onToggleCollapse?.();
								}}
								aria-expanded={!collapsed}
								aria-label={collapsed ? 'Expandir publicación' : 'Colapsar publicación'}
								title={collapsed ? 'Expandir' : 'Colapsar'}
								class="btn-icono"
							>
								<Icon name={collapsed ? 'ChevronDown' : 'ChevronUp'} />
							</button>
						{/if}
						<Menu buttonLabel="Opciones de la publicación" items={itemsMenu} />
					{/if}
				</div>
			</header>

<style>
	/* Cabecera en dos zonas: identidad a la izquierda, metadatos y menú a la
	 * derecha. Antes eran cuatro columnas con una zona central vacía que
	 * empujaba la fecha al borde. */
	.cabecera {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}
	.autor {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		flex: 1 1 auto;
		min-width: 0;
		padding: 0;
		min-height: var(--toque-min);
		background: none;
		border: 0;
		color: inherit;
		text-align: left;
		cursor: pointer;
		border-radius: var(--radius-sm);
	}
	.autor:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}
	.autor-texto {
		display: flex;
		align-items: baseline;
		gap: 0.375rem;
		min-width: 0;
	}
	.autor-nombre {
		font-size: var(--text-body);
		font-weight: 600;
		color: var(--color-ink-900);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.autor:hover .autor-nombre {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.autor-lugar {
		font-size: var(--text-caption);
		color: var(--color-ink-600);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		flex: none;
	}
	.fecha {
		font-size: var(--text-caption);
		color: var(--color-ink-600);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	.sello {
		font-size: var(--text-caption);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-success-deep);
		background: var(--color-success-soft);
		border-radius: var(--radius-full);
		padding: 0.125rem 0.5rem;
	}
	.btn-icono {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: var(--toque-min);
		min-height: var(--toque-min);
		border: 0;
		background: none;
		color: var(--color-ink-600);
		cursor: pointer;
		border-radius: var(--radius-sm);
	}
	.btn-icono:hover {
		background: var(--color-ink-100);
		color: var(--color-ink-900);
	}
</style>
