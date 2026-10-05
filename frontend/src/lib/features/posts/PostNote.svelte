<!--
TYPE: Functional
ROLE: Tarjeta formal única de posta en feed, guardados, perfil, grupo y detalle
RESPONSIBILITY: Tarjeta monocroma con cabecera formal autor-fecha e iconos por propiedad en cabecera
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

	import PostPaper from '$lib/features/posts/PostPaper.svelte';
	import PostDetails from '$lib/features/posts/PostDetails.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import { safeFormatDate, safeUrl } from '$lib/utils/format';
	import { propertyOfPost, propertyLabel } from '$lib/features/posts/note-palette';
	import { keyDetailOf, rowsOf } from '$lib/features/posts/post-note';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import ReactionBar from '$lib/features/posts/ReactionBar.svelte';
	import Menu, { type ItemMenu } from '$lib/design-system/primitives/Menu.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { shareUrl, copiarAlPortapapeles } from '$lib/features/posts/share';
	import { verboResolver, byExpiring } from '$lib/domain/post';
	import { safeFullDate, cardDate, formatNumber } from '$lib/utils/format';
	import type { Post } from '$lib/domain/post';

	import { iconForProperty } from '$lib/features/posts/category-icons';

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
		onMore?: () => void;
		onSave?: () => void;
		onShare?: () => void;
		onMute?: () => void;
		onReport?: () => void;
		onEdit?: () => void;
		onDelete?: () => void;
		onAuthor?: () => void;
		onOpen?: () => void;
		reactionCounts?: Record<string, number>;
		reactionMine?: string[];
		reactionReactors?: Record<string, string[]> | null;
		onToggleReaction?: (emoji: string) => void;
	};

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
		onMore,
		onSave,
		onShare,
		onMute,
		onReport,
		onEdit,
		onDelete,
		onAuthor,
		onOpen,
		reactionCounts,
		reactionMine = [],
		reactionReactors = null,
		onToggleReaction
	}: Props = $props();

	// Propósito: iconos puros en la cabecera superior derecha (UI-57),
	// junto al «···»; la tarjeta es monocroma, sin color por propiedad.
	// Si falla, se usa un solo icono sin romper la tarjeta.
	let propiedad = $derived(propertyOfPost(post));
	// Propósito: iconografía pura (UI-52): una fila con un icono por
	// propiedad del post; fallback a la legacy cuando viene vacío.
	// Si falla, muestra un solo icono sin romper la tarjeta.
	let propiedades = $derived(
		(post.propiedades?.length ? post.propiedades : [propiedad]).filter(
			(p, i, a) => a.indexOf(p) === i
		)
	);
	let visibleRows = $derived(rowsOf(rows));
	let activeKeyDetail = $derived(
		(() => {
			const base =
				keyDetail ??
				keyDetailOf(post.categoria, {
					precio: post.precio ?? null,
					moneda: null,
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
	let screenReaderDate = $derived(safeFullDate(post.created_at));
	let detalleUrl = $derived(`/postas/${post.id}`);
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
						detalleAbierto = true;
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
				isMine && onEdit
					? { label: 'Editar', icon: 'Pencil' as const, action: () => onEdit?.() }
					: null,
				isMine && onDelete
					? { label: 'Borrar', icon: 'Trash' as const, danger: true, action: () => onDelete?.() }
					: null
			] as (ItemMenu | null)[]
		).filter((x): x is ItemMenu => x !== null)
	);
	// Propósito: menú emergente del autor (UI-55): avatar+nombre disparan
	// Ver perfil y Silenciar; Silenciar sale del "···" para no duplicar.
	// Si falla, el menú cierra sin navegar.
	let authorOpen = $state(false);
	let authorItems: ItemMenu[] = $derived(
		(
			[
				onAuthor
					? {
							label: 'Ver perfil',
							icon: 'User' as const,
							action: () => {
								authorOpen = false;
								onAuthor?.();
							}
						}
					: null,
				!isMine && onMute
					? {
							label: `Silenciar a @${post.author_username}`,
							icon: 'EyeOff' as const,
							action: () => {
								authorOpen = false;
								onMute?.();
							}
						}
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

	// Propósito: si la foto cae (404/error), se muestra el recuadro
	// imagen-rota compacto en vez de un hueco gigante.
	// Si falla, queda el recuadro con icono y la tarjeta no se rompe.
	let brokenLocal = $state(false);
	// Propósito: shimmer mientras la foto carga (se apaga al cargar o fallar).
	let photoLoaded = $state(false);
	// Propósito: la foto del backend llega relativa (/medios/…) y cuelga de la API;
	// safeUrl la absolutiza igual que en perfil y grupo.
	let photoSrc = $derived(safeUrl(post.foto));
	// Propósito: la API expone miniatura (?t=mini) solo para medios propios;
	// el feed pide mini primero y la completa solo si hace falta.
	let photoMini = $derived(photoSrc && photoSrc.includes('/medios/') ? `${photoSrc}?t=mini` : null);
	// Propósito: modal de detalle (POST-12): el contenido que antes vivía en
	// la pestaña Detalle (foto, renglones, lector, datos) se abre desde el
	// "···" sin navegar. Si falla, el modal cierra sin romper la tarjeta.
	let detalleAbierto = $state(false);
	$effect(() => {
		void post.foto;
		brokenLocal = false;
		photoLoaded = false;
	});
	let photoFailed = $derived(imageError || brokenLocal);
</script>

{#if post.visibilidad === 'privada' && !isMine}
	<!-- Estado privada: no se dibuja contenido. -->
	<span class="sr-only">Contenido privado</span>
{:else if loading}
	<div role="status" aria-label="Cargando posta" class="post-esqueleto animate-pulse">
		<span class="sr-only">Cargando…</span>
	</div>
{:else}
	<PostPaper id={post.id} estilo={post.estilo}>
		<article
			aria-label={`Post de @${post.author_username}: ${post.titulo}`}
			data-size={size}
			class="post-zonas {isMine ? 'es-mia' : ''} {isDeleting ? 'borrandose' : ''} {post.resolved
				? 'resuelta'
				: ''}"
		>
			<!-- Encabezado formal (UI-60): izquierda autor | centro iconos | derecha fecha + ···. -->
			<div class="fila-ac-ad cabecera">
				<div
					class="cab-zona cab-zona-autor bi-autor-wrap"
					data-zona="autor"
					onfocusout={(e) => {
						if (
							e.currentTarget instanceof Node &&
							e.relatedTarget instanceof Node &&
							e.currentTarget.contains(e.relatedTarget)
						)
							return;
						authorOpen = false;
					}}
					onkeydown={(e) => {
						if (e.key === 'Escape') authorOpen = false;
					}}
				>
					<button
						type="button"
						class="bi-autor cabecera-autor"
						onclick={(e) => {
							parar(e);
							authorOpen = !authorOpen;
						}}
						aria-haspopup="menu"
						aria-expanded={authorOpen}
						aria-label={`Acciones de ${post.author_username}`}
					>
						<span class="bi-avatar" data-ui="avatar" aria-hidden="true"
							>{(post.author_username ?? '?').slice(0, 1).toUpperCase()}</span
						>
						<span class="cabecera-usuario" data-ui="usuario"
							>@{post.author_username}{placeInAuthor ? ` · ${placeInAuthor}` : ''}</span
						>
					</button>
					{#if authorOpen && authorItems.length}
						<ul
							role="menu"
							aria-label={`Acciones de ${post.author_username}`}
							class="menu-autor border border-ink-300 bg-paper-raised py-1 shadow-md"
						>
							{#each authorItems as item (item.label)}
								<li role="none">
									<button
										type="button"
										role="menuitem"
										class="flex min-h-[44px] w-full cursor-pointer items-center gap-2 px-4 text-left text-body text-ink-900 hover:bg-ink-200"
										onclick={(e) => {
											parar(e);
											item.action();
										}}
										onkeydown={(e) => {
											if (e.key === 'Escape') authorOpen = false;
										}}
										aria-label={item.label}
									>
										{#if item.icon}<Icon name={item.icon} />{/if}
										{item.label}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
				<span class="cab-zona cab-zona-iconos ad-estado" data-zona="iconos" data-ui="iconos">
					{#if size !== 'mini'}
						<p class="cc-propiedades">
							{#each propiedades as p (p)}<span class="cc-prop" title={propertyLabel(p)}
									><Icon name={iconForProperty(p)} tamano={20} etiqueta={propertyLabel(p)} /></span
								>{/each}
						</p>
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
			<!-- CI foto 4:3 (mini 40×40) + CC texto + CD dato key. -->
			<div class="fila-centro">
				{#if photoSrc && !photoFailed}
						<img
						class="ci-foto"
						class:foto-cargando={!photoLoaded}
						src={photoSrc}
						srcset={photoMini ? `${photoMini} 400w, ${photoSrc} 1200w` : undefined}
						sizes="(max-width: 700px) 100vw, 700px"
						alt={post.titulo}
						loading="lazy"
						width={size === 'mini' ? 40 : 400}
						height={size === 'mini' ? 40 : 300}
						onload={() => {
							photoLoaded = true;
						}}
						onerror={() => {
							brokenLocal = true;
						}}
					/>
				{:else if photoSrc && photoFailed}
					<div
						class="ci-foto-error"
						role="img"
						aria-label={`La imagen de «${post.titulo}» no cargó`}
					>
						<Icon name="ImageOff" tamano={24} />
					</div>
				{/if}
				<div class="cc-texto">
					<a
						class="cc-titulo"
						href={detalleUrl}
						aria-label={`Abrir el post «${post.titulo}»`}
						onclick={() => onOpen?.()}
					>
						{post.titulo}
					</a>
					{#if size !== 'mini'}
						<p class="cc-cuerpo">{post.cuerpo}</p>
						{#each visibleRows as r}
							<p class="cc-renglon">
								<span class="cc-etiqueta">{r.label}</span> <span class="cc-valor">{r.value}</span>
							</p>
						{/each}
						{#if post.tag}
							<span class="cc-chip">{post.tag}</span>
						{/if}
					{/if}
				</div>
				{#if showKeyDetail}
					<p class="cd-clave" data-kind={showKeyDetail.kind}>
						{showKeyDetail.kind === 'lugar' ? `Lugar: ${showKeyDetail.text}` : showKeyDetail.text}
					</p>
				{/if}
			</div>
			{#if size !== 'mini'}
				<!-- BI respuesta discreta (UI-54) + BD conteos (el autor vive en la cabecera, UI-53). -->
				<div class="fila-abajo">
					{#if onToggleReaction}
						<ReactionBar
							counts={reactionCounts ?? {}}
							myReacts={reactionMine}
							reactors={reactionReactors}
							onToggle={(e) => onToggleReaction?.(e)}
						/>
					{/if}
					{#key myResponses.join(',')}
						{#if post.resolved}
							<!-- Estado honesto: resuelta/vendida → sin acción, con motivo. -->
							<span class="respuesta-discreta esta-off" title="Esta posta ya está resuelta"
								>Resuelta</span
							>
						{:else if isMine}
							<!-- Estado honesto: propia → sin acción, con motivo. -->
							<span class="respuesta-discreta esta-off" title="Es tu propia posta">Tu posta</span>
						{:else if myResponses.length}
							<span
								class="respuesta-discreta"
								title="Ya adheriste con {verbLabels(myResponses[0] ?? '')}"
								>· {verbLabels(myResponses[0] ?? '')}</span
							>
						{/if}
					{/key}
					{#key Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}
						<p class="bd-conteos">
							<span class="bd-conteo"><Icon name="MessageCircle" /> {post.n_mensajes ?? 0}</span>
							<span class="dis07-rodillo"
								>+{Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}</span
							>
							{#if isMine}<span class="bd-conteo"
									><Icon name="Bookmark" /> {post.n_guardados ?? 0}</span
								>{/if}
						</p>
					{/key}
				</div>
			{/if}
		</article>
	</PostPaper>
	<Modal bind:open={detalleAbierto} title={post.titulo}>
		<div class="flex flex-col gap-4" aria-label="Detalle de la posta">
			{#if post.foto && !photoFailed}
				<img
					src={post.foto}
					alt="Foto de {post.titulo}"
					class="aspect-[4/3] w-full object-cover"
					loading="lazy"
				/>
			{/if}
			<PostDetails items={post.items ?? []} />
			{#if meetupText}
				<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Encuentro fijado">
					<h2 class="font-display text-base font-semibold text-ink-900">Encuentro fijado</h2>
					<p class="mt-1 text-body text-ink-700">{meetupText}</p>
				</section>
			{/if}
			<section class="border border-ink-200 bg-paper-raised p-3" aria-label="Datos de publicación">
				<h2 class="font-display text-base font-semibold text-ink-900">Datos</h2>
				<p class="mt-1 text-body text-ink-700">
					Publicada {safeFormatDate(post.created_at)}{typeof post.vistas === 'number'
						? ` · ${post.vistas} vistas`
						: ''}{post.expires_at ? ` · Vence ${safeFormatDate(post.expires_at)}` : ''}
				</p>
				{#if post.resolved}<p class="mt-1 text-body font-semibold text-ink-900" role="status">
						{verboResolver(post.categoria)}
					</p>{/if}
			</section>
		</div>
	</Modal>
{/if}

<style>
	.post-zonas {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1rem 1rem 1.1rem;
		min-width: 0;
		overflow: hidden;
		box-shadow: var(--shadow-sm);
		transition:
			translate var(--duration-base) var(--ease-out),
			box-shadow var(--duration-base) var(--ease-out);
	}
	.post-zonas:hover {
		translate: 0 -4px;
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
	.cabecera {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		max-width: 100%;
		min-height: var(--toque-min);
		flex-wrap: wrap;
		overflow: hidden;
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
	/* Fila de iconos puros por propiedad (UI-52, UI-57 en cabecera
	 * superior derecha junto al «···»): sin texto visible, en línea,
	 * sin romper la tarjeta; el nombre va en etiqueta/title. */
	.cc-propiedades {
		display: flex;
		flex: none;
		flex-wrap: nowrap;
		align-items: center;
		gap: 0.35rem;
		margin: 0;
		min-width: 0;
		color: var(--color-ink-600);
	}
	.cc-prop {
		display: inline-flex;
		align-items: center;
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
	.fila-centro {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: flex-start;
		min-width: 0;
	}
	/* Con foto la fila es columna: el wrap por bases no dispara
	 * (foto 100% + texto base 0 caben en una línea) y el texto
	 * quedaba aplastado a la derecha. */
	.fila-centro:has(> .ci-foto) {
		flex-direction: column;
		align-items: stretch;
	}
	/* UI-59 cómoda: la foto sangra de borde a borde de la tarjeta.
	 * flex-basis 100% la fuerza a su propia fila: sin esto el texto
	 * queda aplastado en una columna angosta a su derecha. */
	.ci-foto {
		width: calc(100% + 2rem);
		margin: 0 -1rem;
		flex: 1 1 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		background: var(--color-ink-100);
	}
	/* Mientras la foto carga se ve el shimmer del sistema en vez de
	 * un gris plano (mismo keyframe global que el esqueleto). */
	.ci-foto.foto-cargando {
		background: linear-gradient(90deg, var(--color-ink-200) 25%, var(--color-ink-100) 50%, var(--color-ink-200) 75%);
		background-size: 200% 100%;
		animation: skel-pulso 1.2s ease-in-out infinite;
	}
	@keyframes skel-pulso {
		from { background-position: 200% 0; }
		to { background-position: -200% 0; }
	}
	@media (prefers-reduced-motion: reduce) {
		.ci-foto.foto-cargando { animation: none; }
	}
	[data-size='mini'] .ci-foto {
		width: 40px;
		height: 40px;
		aspect-ratio: auto;
	}
	[data-size='mini'].post-zonas,
	.post-zonas[data-size='mini'] {
		max-width: 120px;
		min-height: 96px;
	}
	.ci-foto-error {
		display: flex;
		align-items: center;
		justify-content: center;
		width: calc(100% + 2rem);
		margin: 0 -1rem;
		flex: none;
		aspect-ratio: 16 / 9;
		background: var(--color-ink-100);
		font-size: var(--text-display); /* peldaño display (DIS-02) */
	}
	.cc-texto {
		min-width: 0;
		max-width: 100%;
		flex: 1 1 0;
		overflow-wrap: anywhere;
	}
	/* Título a 2 líneas sin desborde (UI-57): el clamp legacy
	 * (-webkit-line-clamp) desborda el "…" 8px en cajas angostas
	 * porque la última línea queda exacta; bloque + altura máxima
	 * de 2 líneas recorta igual sin scroll horizontal. */
	.cc-titulo {
		display: block;
		overflow: hidden;
		min-width: 0;
		max-width: 100%;
		max-height: 3.45rem;
		max-height: 2lh;
		min-height: var(--toque-min);
		overflow-wrap: anywhere;
		font-size: var(--text-display);
		font-weight: 800;
		line-height: 1.15;
	}
	/* Cuerpo a 3 líneas sin desborde (igual que .cc-titulo): el clamp legacy
	 * (-webkit-line-clamp) desborda el "…" en cajas angostas;
	 * bloque + altura máxima de 3 líneas recorta igual. */
	.cc-cuerpo {
		display: block;
		overflow: hidden;
		min-width: 0;
		max-width: 100%;
		max-height: 4.22rem;
		max-height: 3lh;
		overflow-wrap: anywhere;
	}
	[data-size='completo'] .cc-cuerpo {
		display: block;
	}
	.cc-renglon {
		min-width: 0;
		max-width: 100%;
		overflow-wrap: anywhere;
	}
	.cc-etiqueta {
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
	.cc-valor {
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.cc-chip {
		display: inline-block;
		border: 1px solid currentColor;
		padding: 0.05rem 0.5rem;
		font-size: var(--font-caption);
	}
	.cd-key {
		font-weight: 800;
		text-align: right;
		white-space: nowrap;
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
	.cd-key[data-kind='fecha'] {
		border: 1px solid currentColor;
		padding: 0.25rem 0.5rem;
	}
	/* Respuesta discreta (UI-54): icono + etiqueta pequeña en la
	 * misma fila de conteos; sin botón protagonista. */
	.respuesta-discreta {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
	.respuesta-etiqueta {
		white-space: nowrap;
	}
	.esta-off {
		font-style: italic;
	}
	.fila-abajo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		min-height: var(--toque-min);
	}
	.bi-autor-wrap {
		position: relative;
		display: flex;
		flex: 1 1 auto;
		min-width: 0;
	}
	.menu-autor {
		position: absolute;
		top: 100%;
		left: 0;
		z-index: var(--z-menu);
		width: 220px;
		max-width: calc(100vw - 1rem);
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
	}
	/* UI-59: conteos discretos, nunca protagonistas. */
	.bd-conteos {
		margin-left: auto;
		display: flex;
		gap: 0.75rem;
		font-size: var(--text-micro);
		color: var(--color-ink-600);
		font-variant-numeric: tabular-nums;
	}
	.bd-conteo {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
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
