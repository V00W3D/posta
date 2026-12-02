<!--
TYPE: Functional
ROLE: Tarjeta formal única de posta en feed, guardados, perfil, grupo y detalle
RESPONSIBILITY: Tarjeta del muro con cabecera formal autor-fecha
MAIN OPERATION: Renderiza cabecera (avatar+autor, fecha), título, cuerpo, foto compacta y acciones; el disparador de reacciones vive abajo-izquierda dentro de la tarjeta; el "···" abre el modal de detalle (foto, renglones, lector, datos)
-->
<script lang="ts">
	/**
	 * @component Posta
	 * @description Tarjeta única de posta (DIS-04): mini/tarjeta/completo con
	 *              anatomía por zonas AI AC AD / CI CC CD / BI BC BD. La tarjeta
	 *              es un enlace al detalle; los botones internos paran la
	 *              propagación y tienen foco propio.
	 *
	 * @prop {Posta} posta - Posta a dibujar.
	 * @prop {'mini'|'tarjeta'|'completo'} tamano - Nivel de detalle.
	 */

	import PostPaper from '$lib/features/postas/PostPaper.svelte';
	import PostNoteHeader from '$lib/features/postas/PostNoteHeader.svelte';
	import PostNoteStats from '$lib/features/postas/PostNoteStats.svelte';
	import PostNoteDetail from '$lib/features/postas/PostNoteDetail.svelte';
		import CarruselFotos from '$lib/features/postas/CarruselFotos.svelte';
	import PostVerdict from '$lib/features/postas/PostVerdict.svelte';
import DocRender from '$lib/features/postas/DocRender.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
import { extractText, imageUrls, shortTitle } from '$lib/contracts/doc';
	import { safeUrl } from '$lib/utils';
	import {keyDetailOf, rowsOf} from '$lib/features/postas/post-note';
	import { formatNumber, safeFormatDate } from '$lib/utils';
	import type { Post } from '$lib/dominio/post';
	import type {ReactionProps} from '$lib/features/postas/reaction-props';
	import type { Snippet } from 'svelte';

	type Row = {
		label: string;
		value: string;
	};

	type Props = {
		post: Post;
		size?: 'mini' | 'tarjeta' | 'completo';
		saved?: boolean;
		loading?: boolean;
		isDeleting?: boolean;
		imageError?: boolean;
		isMine?: boolean;
		myResponses?: string[];
		counts?: Record<string, number>;
		verbLabels?: (t: string) => string;
		rows?: Row[];
		keyDetail?: { kind: string; text: string } | null;
		meetupText?: string | null;
		onRespond?: (tipo: string) => void;
		onOffer?: () => void;
		onSave?: () => void;
		onShare?: () => void;
		onMute?: () => void;
		onReport?: () => void;
		onEdit?: () => void;
		onDelete?: () => void;
		onResolve?: () => void;
		resolveLabel?: string;
		onToggleDisponible?: () => void;
		pie?: Snippet;
		disponible?: boolean;
		mostrarDisponible?: boolean;
		onAuthor?: () => void;
		onOpen?: () => void;
		/** Mercado: abre el MD con el vendedor (sin comentarios públicos). */
		onCharlar?: () => void;
		/** Si es true, DocRender omite las fotos (las muestra una galería aparte). */
		sinFotos?: boolean;
		/** Tocar la foto: por defecto abre el carrusel; el feed lo redirige al detalle. */
		onPhoto?: (urls: string[], index: number) => void;
	} & ReactionProps;

	let {
		post,
		size = 'tarjeta',
		saved = false,
		loading = false,
		isDeleting = false,
		imageError = false,
		isMine = false,
		myResponses = [],
		counts = {},
		verbLabels = (t: string) => t,
		rows = [],
		keyDetail = null,
		meetupText = null,
		onRespond,
		onOffer,
		onSave,
		onShare,
		onMute,
		onReport,
		onEdit,
		onDelete,
		onResolve,
		resolveLabel,
		onToggleDisponible,
		pie,
		disponible = true,
		mostrarDisponible = false,
		onAuthor,
		onOpen,
		onCharlar,
		sinFotos = false,
		onPhoto,
		reactionCounts,
		reactionMine = [],
		reactionReactors = null,
		reactionPostId = null,
		onToggleReaction,
		onComentarios
	}: Props = $props();

	// Propósito: iconos puros en la cabecera superior derecha (UI-57),
	let activeKeyDetail = $derived(
		(() => {
			const base =
				keyDetail ??
				keyDetailOf(post.canal, {
					precio: post.precio ?? null,
					moneda: null,
					fecha: post.fecha_evento ? safeFormatDate(post.fecha_evento) : null,
					zona: post.lugar ?? post.author_vive_en ?? null
				});
			// Propósito: el precio crudo del backend ("12500") se agrupa es-AR.
			// Si no parsea a número se muestra tal cual, sin romper la tarjeta.
			if (base.kind === 'precio' && base.text) {
				const n = Number(base.text.replace(/\./g, '').replace(',', '.'));
				if (Number.isFinite(n)) return { ...base, text: formatNumber(n) };
			}
			return base;
		})()
	);
	// Propósito: si el dato clave ya es el precio, no se repite en las filas.
	// Se lee de activeKeyDetail (no de showKeyDetail) para no cerrar un ciclo
	// de derivación: showKeyDetail depende de visibleRows.
	// Si falla, se muestran todas las filas como antes.
	let visibleRows = $derived(
		activeKeyDetail?.kind === 'precio' || activeKeyDetail?.kind === 'fecha'
			? rowsOf(rows).filter((r) => r.label.toLowerCase() !== activeKeyDetail!.kind)
			: rowsOf(rows)
	);
	// Propósito: el lugar no se duplica ni en la fila del autor ni como dato
	// clave cuando ya va en los renglones etiquetados (PROP-09).
	// Si falla, se muestra igual que antes.
	let showKeyDetail = $derived(
		activeKeyDetail && activeKeyDetail.kind !== 'nada' && size !== 'mini'
			? activeKeyDetail.kind === 'lugar' && visibleRows.some((r) => r.label === 'Lugar')
				? null
				: activeKeyDetail
			: null
	);
	// Propósito: carrusel de fotos (índice tocado en la galería).
	// Propósito: modal de detalle (POST-12): el contenido que antes vivía en
	// la pestaña Detalle (foto, renglones, lector, datos) se abre desde el
	// "···" sin navegar. Si falla, el modal cierra sin romper la tarjeta.
	let carouselOpen = $state(false);

	/** Abre el carrusel con comentarios en la foto dada (modal reutilizado del post). */
	export const openPhoto = (i = 0): void => {
		carouselIndex = i;
		carouselOpen = true;
	};
	let carouselIndex = $state(0);
	let carouselPhotos = $state<string[]>([]);
	let detalleAbierto = $state(false);
	// Propósito: las publicaciones largas se pueden colapsar desde la
	// cabecera (botón chevrón); colapsada solo queda cabecera+reacciones.
	let collapsed = $state(false);
	// Propósito: las etiquetas viven colapsadas para no molestar; al abrir
	// se listan hacia abajo con wrap ordenado dentro de la tarjeta.
	let tagsOpen = $state(false);
	let allTags = $derived(post.tag ? [post.tag, ...(post.etiquetas ?? [])] : [...(post.etiquetas ?? [])]);
	let isLong = $derived(
		size === 'tarjeta' &&
			(extractText(post.doc).length > 500 ||
				visibleRows.length > 4 ||
				imageUrls(post.doc).length > 1)
	);
	$effect(() => {
		post.id;
		collapsed = false;
		tagsOpen = false;
	});
</script>

{#if post.visibilidad === 'privada' && !isMine}
	<!-- Estado privada: no se dibuja contenido. -->
	<span class="sr-only">Contenido privado</span>
{:else if loading}
	<div role="status" aria-label="Cargando publicación" class="post-esqueleto round-lg animate-pulse">
		<span class="sr-only">Cargando…</span>
	</div>
{:else}
	<PostPaper id={post.id} estilo={post.estilo}>
		<article
			aria-label={`Post de @${post.author_username}: ${shortTitle(post.doc)}`}
			data-size={size}
			class="post-zonas {isMine ? 'es-mia' : ''} {isDeleting ? 'borrandose' : ''} {post.resolved
				? 'resuelta'
				: ''}"
		>
			<!-- Encabezado formal (UI-60): izquierda autor | centro iconos | derecha fecha + ···. -->
			<PostNoteHeader
				post={post}
				size={size}
				saved={saved}
				{isMine}
				{resolveLabel}
				{disponible}
				{mostrarDisponible}
				onAuthor={onAuthor}
				onMute={onMute}
				onSave={onSave}
				onShare={onShare}
				onReport={onReport}
				onEdit={onEdit}
				onDelete={onDelete}
				onResolve={onResolve}
				onOffer={onOffer}
				onToggleDisponible={onToggleDisponible}
				onDetail={() => (detalleAbierto = true)}
				activeKeyDetail={activeKeyDetail}
				showCollapse={isLong}
				{collapsed}
				onToggleCollapse={() => (collapsed = !collapsed)}
			/>
			<!-- Documento por bloques + CD dato key (se oculta al colapsar). -->
			{#if !collapsed}
				<div class="fila-centro">
				{#if size === 'mini'}
					{#if imageUrls(post.doc).length > 0}
						<img
							class="ci-foto"
							src={safeUrl(imageUrls(post.doc)[0])}
							alt=""
							loading="lazy"
							width={40}
							height={40}
						/>
					{/if}
				{:else}
					<DocRender
						doc={post.doc}
						postId={post.id}
						sinFotos={sinFotos}
						onPhoto={(urls, i) => {
							if (onPhoto) {
								onPhoto(urls, i);
								return;
							}
							carouselPhotos = urls;
							carouselIndex = i;
							carouselOpen = true;
						}}
					/>
				{/if}
				<div class="cc-texto">
					{#if size !== 'mini'}
						{#each visibleRows.filter((r) => r.label !== 'Lugar') as r}
							<p class="cc-renglon">
								<span class="cc-etiqueta">{r.label}</span> <span class="cc-valor">{r.value}</span>
							</p>
						{/each}
					{/if}
				</div>
				{#if showKeyDetail}
					{#if showKeyDetail.kind === 'lugar'}
						<p class="cd-clave" data-kind="lugar" title="Ubicación aproximada, no exacta">
							<Icon name="MapPin" decorativo />
							<span>{showKeyDetail.text}</span>
							<span class="cd-zona">zona aproximada</span>
						</p>
					{:else}
						<p class="cd-clave" data-kind={showKeyDetail.kind}>{showKeyDetail.text}</p>
					{/if}
				{/if}
				</div>
				{#if size !== 'mini'}
					{@const lugar = visibleRows.find((r) => r.label === 'Lugar')}
					{#if lugar}
						<p class="cc-renglon cc-lugar cc-lugar-solo" title="Ubicación aproximada, no exacta">
							<Icon name="MapPin" decorativo />
							<span class="cc-valor">{lugar.value}</span>
							<span class="cd-zona">zona aproximada</span>
						</p>
					{/if}
					{#if allTags.length > 0}
						<div class="cc-tags">
							<button
								type="button"
								class="cc-tags-toggle"
								aria-expanded={tagsOpen}
								aria-controls={`etiquetas-${post.id}`}
								onclick={() => (tagsOpen = !tagsOpen)}
							>
								<Icon name="Tag" decorativo />
								<span class="cc-tags-nombre">Etiquetas</span>
								<span>({allTags.length})</span>
								<Icon name={tagsOpen ? 'ChevronUp' : 'ChevronDown'} decorativo />
							</button>
							{#if tagsOpen}
								<div class="cc-tags-lista" role="list" aria-label="Etiquetas" id={`etiquetas-${post.id}`}>
									{#each allTags as e}
										<span class="cc-chip round-full" role="listitem">{e}</span>
									{/each}
								</div>
							{/if}
						</div>
					{/if}
				{/if}
			{/if}
			<PostVerdict
				postId={post.id}
				kind={post.verdict_kind}
				winner={post.verdict_winner}
				percent={post.verdict_percent}
				votes={post.verdict_votes}
				isMine={isMine ?? false}
			/>
			<PostNoteStats
				post={post}
				{counts}
				{myResponses}
				{verbLabels}
				{isMine}
				reactionCounts={reactionCounts}
				reactionMine={reactionMine}
				reactionReactors={reactionReactors}
				reactionPostId={reactionPostId}
				onToggleReaction={onToggleReaction}
				onComentarios={onComentarios}
				onCharlar={onCharlar}
			/>
			{#if pie && !collapsed}{@render pie()}{/if}
		</article>
	</PostPaper>
	<PostNoteDetail post={post} bind:open={detalleAbierto} meetupText={meetupText} />
	<CarruselFotos photos={carouselPhotos} {post} bind:index={carouselIndex} bind:open={carouselOpen} />
{/if}

<style>
	.post-zonas {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
		padding: 1.25rem;
		min-width: 0;
		/* Sin recorte: el menú «···» flota fuera de la tarjeta; recortar
		   acá lo hacía invisible en colapsadas. */
		transition:
			translate var(--duration-base) var(--ease-out),
			box-shadow var(--duration-base) var(--ease-out);
	}
	/* La elevación la resuelve PostPaper (superficie); acá no se duplica. */
	.post-zonas:hover {
		box-shadow: var(--shadow-md);
	}
	.post-zonas:focus-within {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}
	.es-mia {
		border-bottom: 3px solid var(--color-brand);
	}
	.resuelta {
		opacity: 0.85;
	}
	.borrandose {
		transition: transform 180ms ease-in;
		transform: perspective(600px) rotateX(-90deg);
	}
	/* Cabecera formal (UI-58): 4 zonas fijas autor | fecha | iconos | ···;
	 * flex que no se empujan (min-width:0, ellipsis), a 320 envuelve
	 * sin solapes ni scroll horizontal. */
	.fila-centro {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: flex-start;
		min-width: 0;
	}
	/* Mini: pulgar 40×40 sin sangrado. */
	[data-size='mini'] .ci-foto {
		width: 40px;
		height: 40px;
		aspect-ratio: auto;
		object-fit: cover;
		background: var(--color-ink-100);
	}
	[data-size='mini'].post-zonas,
	.post-zonas[data-size='mini'] {
		max-width: 120px;
		min-height: 96px;
	}
	.cc-texto {
		min-width: 0;
		max-width: 100%;
		/* Base legible: si no entran 16rem junto a la foto, el texto
		 * baja debajo en vez de quedar en migajas. */
		flex: 1 1 16rem;
		overflow-wrap: anywhere;
	}
	/* Título a 2 líneas sin desborde (UI-57): el clamp legacy
	 * (-webkit-line-clamp) desborda el "…" 8px en cajas angostas
	 * porque la última línea queda exacta; bloque + altura máxima
	 * de 2 líneas recorta igual sin scroll horizontal. */
	/* Cuerpo a 3 líneas sin desborde (igual que .cc-titulo): el clamp legacy
	 * (-webkit-line-clamp) desborda el "…" en cajas angostas;
	 * bloque + altura máxima de 3 líneas recorta igual. */
	.cc-renglon {
		min-width: 0;
		max-width: 100%;
		overflow-wrap: anywhere;
	}
	.cc-renglon.cc-lugar {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	/* Zona a ancho completo bajo el contenido: en la columna lateral
	 * de 2 renglones se partía en cuadrícula (título | Tucumán, / zona).
	 * Acá respira en una línea (o envuelve entera en angosto). */
	.cc-renglon.cc-lugar-solo {
		display: flex;
		flex-wrap: wrap;
		row-gap: 0.15rem;
	}
	.cc-lugar-solo .cc-valor,
	.cc-lugar-solo .cd-zona {
		white-space: nowrap;
	}
	.cc-etiqueta {
		font-size: var(--text-caption);
		color: var(--color-ink-600);
	}
	.cc-valor {
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.cc-chip {
		display: inline-block;
		flex: 0 1 auto;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		border: 0;
		background: var(--color-brand-soft);
		color: var(--color-brand-ink);
		padding: 0.15rem 0.65rem;
		font-size: var(--text-caption);
		font-weight: 600;
		white-space: nowrap;
	}
	/* Etiquetas colapsadas: el botón no molesta; abierta la lista baja
	 * con wrap ordenado dentro del ancho de la tarjeta. */
	.cc-tags {
		margin-top: 0.35rem;
		max-width: 100%;
		min-width: 0;
	}
	.cc-tags-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 44px;
		max-width: 100%;
		white-space: nowrap;
		border: 0;
		background: none;
		padding: 0;
		font-size: var(--text-caption);
		font-weight: 600;
		color: var(--color-ink-600);
		cursor: pointer;
	}
	.cc-tags-toggle:hover {
		color: var(--color-ink-900);
	}
	.cc-tags-nombre {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.cc-tags-lista {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		max-width: 100%;
		margin-top: 0.25rem;
	}
	/* Fila del dato clave: vive dentro de la tarjeta, no se sale ni se
	 * superpone; si no cabe pasa a su propia línea (flex-wrap del padre). */
	.cd-clave {
		flex: 1 1 auto;
		min-width: 0;
		max-width: 100%;
		margin: 0;
		font-weight: 800;
		text-align: right;
		/* Estres 320: el precio largo no es nowrap (rompía la fila);
		   envuelve a su línea alineado a la derecha. */
		white-space: normal;
		overflow-wrap: anywhere;
		font-variant-numeric: tabular-nums;
	}
	/* Lugar estilo red social: pin + nombre + aclaración de zona
	 * aproximada (privacidad por diseño: nunca ubicación exacta). */
	/* La fecha del evento es un dato, no un titular: mismo peso que el resto
	 * de los metadatos, con fondo tenue para que se lea como etiqueta. */
	.cd-clave[data-kind='fecha'] {
		font-size: var(--text-caption);
		font-weight: 600;
		text-align: left;
		color: var(--color-ink-700);
		background: var(--color-ink-100);
		border-radius: var(--radius-full);
		padding: 0.125rem 0.5rem;
	}
	.cd-clave[data-kind='lugar'] {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.cd-zona {
		font-size: var(--text-caption);
		font-weight: 400;
		opacity: 0.7;
	}
	/* Respuesta discreta (UI-54): icono + etiqueta pequeña en la
	 * misma fila de conteos; sin botón protagonista. */
	.post-esqueleto {
		min-height: 180px;
		background: var(--color-ink-200);
	}
	@media (prefers-reduced-motion: reduce) {
		.post-zonas,
		.post-zonas:hover {
			translate: none;
			rotate: none;
		}
		.borrandose {
			transform: none;
			opacity: 0;
		}
	}
</style>
