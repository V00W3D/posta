<!--
TYPE: Functional
ROLE: Tarjeta única de posta en feed, guardados, perfil, grupo y detalle
RESPONSIBILITY: Un solo Papelito mini/tarjeta/completo con anatomía por zonas
MAIN OPERATION: Renderiza las zonas AI AC AD / CI CC CD / BI BC BD de una posta
-->
<script lang="ts">
	/**
	 * @component Papelito
	 * @description Tarjeta única de posta (DIS-04): mini/tarjeta/completo con
	 *              anatomía por zonas AI AC AD / CI CC CD / BI BC BD. La tarjeta
	 *              es un enlace al detalle; los botones internos paran la
	 *              propagación y tienen foco propio.
	 *
	 * @prop {Posta} posta - Posta a dibujar.
	 * @prop {'mini'|'tarjeta'|'completo'} tamano - Nivel de detalle.
	 */

	import PostPaper from '$lib/features/posts/PostPaper.svelte';
	import { papelDeCategoria } from '$lib/features/posts/note-palette';
	import { keyDetailOf, visibleVerbs, rowsOf } from '$lib/features/posts/post-note';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';
	import { verboResolver, byExpiring } from '$lib/domain/post';
	import { timeAgo, safeFullDate, formatNumber } from '$lib/utils/format';
	import type { Post } from '$lib/domain/post';

	// Propósito: el backend manda el nombre del icono de la categoría;
	// acá se mapea al nombre de Icono (desconocido → sin icono).
	const ICONOS: Record<string, IconName> = {
		tag: 'Tag',
		search: 'Search',
		'triangle-alert': 'TriangleAlert',
		'hand-heart': 'HandHeart',
		lightbulb: 'Lightbulb',
		wrench: 'Wrench',
		'map-pin': 'MapPin'
	};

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
		onRespond?: (tipo: string) => void;
		onMore?: () => void;
		onSave?: () => void;
		onShare?: () => void;
		onMute?: () => void;
		onReport?: () => void;
		onEdit?: () => void;
		onDelete?: () => void;
		onAuthor?: () => void;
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
		onRespond,
		onMore,
		onSave,
		onShare,
		onMute,
		onReport,
		onEdit,
		onDelete,
		onAuthor
	}: Props = $props();

	// Propósito: el papel manda el color de cinta/pin; la tinta AA la resuelve PostPaper.
	// Si falla, se usa la tinta base y el papel nunca queda ilegible.
	let par = $derived(papelDeCategoria(post.categoria));
	let esChinche = $derived((post.estilo as { borde?: string } | null)?.borde === 'chinche');
	let verbs = $derived(visibleVerbs(post.categoria));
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
	let menuAbierto = $state(false);
	let detalleUrl = $derived(`/postas/${post.id}`);
	let sello = $derived(post.resolved ? verboResolver(post.categoria).toUpperCase() : byExpiring(post) ? 'VENCE EN 3 DÍAS' : null);

	const parar = (e: Event): void => {
		e.stopPropagation();
	}
</script>

{#if post.visibilidad === 'privada' && !isMine}
	<!-- Estado privada: no se dibuja contenido. -->
	<span class="sr-only">Contenido privado</span>
{:else if loading}
	<div role="status" aria-label="Cargando posta" class="papelito-esqueleto animate-pulse">
		<span class="sr-only">Cargando…</span>
	</div>
{:else}
	<PostPaper id={post.id} estilo={post.estilo} pin={par.cinta} categoria={post.categoria}>
		<article
			aria-label={`Posta de ${post.author_username}: ${post.titulo}`}
			data-size={size}
			class="papelito-zonas {isMine ? 'es-mia' : ''} {isDeleting ? 'borrandose' : ''} {post.resolved ? 'resuelta' : ''}"
		>
			<!-- AI cinta/chinche: 56×18 -4°; chinche 14px si borde=chinche. -->
			{#if esChinche}
				<span class="ai-chinche" style:background={par.cinta} aria-hidden="true"></span>
			{:else}
				<span class="ai-cinta" style:background={par.cinta} aria-hidden="true"></span>
			{/if}
			<!-- AC categoría + AD sello y menú. -->
			<div class="fila-ac-ad">
				<p class="ac-categoria" style:color={par.cinta}>
					{#if post.categoria_icon && ICONOS[post.categoria_icon]}
						<Icon name={ICONOS[post.categoria_icon]} />
					{/if}
					<span>{post.categoria.toUpperCase()}</span>
				</p>
				<div class="ad-estado">
					{#if sello}
						<span class="sello dis07-sello">{sello}</span>
					{/if}
					{#if size !== 'mini'}
						<button
							type="button"
							class="menu-btn"
							aria-label="Opciones de la posta"
							aria-expanded={menuAbierto}
							aria-haspopup="menu"
							onclick={(e) => {
								parar(e);
								menuAbierto = !menuAbierto;
							}}
						><Icon name="Ellipsis" /></button>
						{#if menuAbierto}
							<div role="menu" aria-label="Opciones">
								{#if onSave}
									{#key String(saved)}
									<button type="button" role="menuitem" class={saved ? 'dis07-marcador' : ''} onclick={(e) => { parar(e); onSave?.(); menuAbierto = false; }}>
										{saved ? 'Quitar de guardados' : 'Guardar'}
									</button>
									{/key}
								{/if}
								{#if onShare}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onShare?.(); menuAbierto = false; }}>Compartir</button>
								{/if}
								{#if onMute}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onMute?.(); menuAbierto = false; }}>
										Silenciar a @{post.author_username}
									</button>
								{/if}
								{#if onReport}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onReport?.(); menuAbierto = false; }}>Reportar</button>
								{/if}
								{#if isMine && onEdit}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onEdit?.(); menuAbierto = false; }}>Editar</button>
								{/if}
								{#if isMine && onDelete}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onDelete?.(); menuAbierto = false; }}>Borrar</button>
								{/if}
							</div>
						{/if}
					{/if}
				</div>
			</div>
			<!-- CI foto 4:3 (mini 40×40) + CC texto + CD dato key. -->
			<div class="fila-centro">
				{#if post.foto && !imageError}
					<img
						class="ci-foto"
						src={post.foto}
						alt={post.titulo}
						loading="lazy"
						width={size === 'mini' ? 40 : 400}
						height={size === 'mini' ? 40 : 300}
					/>
				{:else if post.foto && imageError}
					<div class="ci-foto-error" role="img" aria-label={`La imagen de «${post.titulo}» no cargó`}><Icon name="ImageOff" tamano={24} /></div>
				{/if}
				<div class="cc-texto">
					<a class="cc-titulo" href={detalleUrl} aria-label={`Abrir «${post.titulo}»`}>
						{post.titulo}
					</a>
					{#if size !== 'mini'}
						<p class="cc-cuerpo">{post.cuerpo}</p>
						{#each visibleRows as r}
							<p class="cc-renglon"><span class="cc-etiqueta">{r.label}</span> <span class="cc-valor">{r.value}</span></p>
						{/each}
						{#if post.tag}
							<span class="cc-chip">{post.tag}</span>
						{/if}
					{/if}
				</div>
				{#if activeKeyDetail && activeKeyDetail.kind !== 'nada' && size !== 'mini'}
					<p class="cd-clave" data-kind={activeKeyDetail.kind}>{activeKeyDetail.text}</p>
				{/if}
			</div>
			{#if size !== 'mini'}
				<!-- BI autor+lugar + BC verbos + BD conteos. -->
				<div class="fila-abajo">
					<button type="button" class="bi-autor" onclick={(e) => { parar(e); onAuthor?.(); }} aria-label={`Ver perfil de ${post.author_username}`}>
						<span class="bi-avatar" aria-hidden="true">{(post.author_username ?? '?').slice(0, 1).toUpperCase()}</span>
						<span title={screenReaderDate ?? undefined}>@{post.author_username} · {timeAgo(post.created_at)}{#if screenReaderDate}<span class="sr-only"> ({screenReaderDate})</span>{/if}{post.lugar ?? post.author_vive_en ? ` · ${post.lugar ?? post.author_vive_en}` : ''}</span>
					</button>
					{#key myResponses.join(',')}
					<div class="bc-verbos">
						{#each verbs.first as v}
							<button
								type="button"
								class="verbo {myResponses.includes(v) ? 'elegido dis07-sello' : ''}"
								aria-pressed={myResponses.includes(v)}
								onclick={(e) => { parar(e); onRespond?.(v); }}
							>{verbLabels(v)}</button>
						{/each}
						{#if verbs.hasMore}
							<button type="button" class="verbo mas" onclick={(e) => { parar(e); onMore?.(); }}>Más</button>
						{/if}
					</div>
					{/key}
					{#key Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}
					<p class="bd-conteos">
						<span class="bd-conteo"><Icon name="MessageCircle" /> {post.n_mensajes ?? 0}</span>
						<span class="dis07-rodillo">+{Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}</span>
						{#if isMine}<span class="bd-conteo"><Icon name="Bookmark" /> {post.n_guardados ?? 0}</span>{/if}
					</p>
					{/key}
				</div>
			{/if}
		</article>
	</PostPaper>
{/if}

<style>
	.papelito-zonas {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 0.75rem 0.9rem 0.85rem;
		box-shadow: var(--shadow-sm);
		transition:
			translate var(--duration-base) var(--ease-out),
			rotate var(--duration-base) var(--ease-out);
	}
	.papelito-zonas:hover {
		translate: 0 -4px;
		rotate: 0.4deg;
	}
	.papelito-zonas:focus-within {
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
	/* AI: cinta 56×18 -4° sobresale 8px; chinche 14px. */
	.ai-cinta {
		position: absolute;
		top: -8px;
		left: 50%;
		width: 56px;
		height: 18px;
		transform: translateX(-50%) rotate(-4deg);
		opacity: 0.85;
	}
	.ai-chinche {
		position: absolute;
		top: -7px;
		left: 50%;
		width: 14px;
		height: 14px;
		border-radius: var(--radius-full);
		transform: translateX(-50%);
	}
	.fila-ac-ad {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.ac-categoria {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: var(--font-caption);
		font-weight: 700;
		letter-spacing: 0.04em;
	}
	.ad-estado {
		display: flex;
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
	.menu-btn {
		min-width: 44px;
		min-height: 44px;
		font-size: var(--text-display-sm); /* peldaño display-sm (DIS-02) */
		line-height: 1;
	}
	.fila-centro {
		display: flex;
		gap: 0.6rem;
		align-items: flex-start;
	}
	.ci-foto {
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		border-radius: var(--radius-sm);
		background: var(--color-ink-200);
	}
	[data-size='mini'] .ci-foto {
		width: 40px;
		height: 40px;
		aspect-ratio: auto;
	}
	[data-size='mini'].papelito-zonas,
	.papelito-zonas[data-size='mini'] {
		max-width: 120px;
		min-height: 96px;
	}
	.ci-foto-error {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		aspect-ratio: 4 / 3;
		background: var(--color-ink-200);
		border-radius: var(--radius-sm);
		font-size: var(--text-display); /* peldaño display (DIS-02) */
	}
	.cc-texto {
		min-width: 0;
		flex: 1;
	}
	.cc-titulo {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		font-size: var(--font-display-sm);
		font-weight: 700;
	}
	.cc-cuerpo {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		overflow-wrap: anywhere;
	}
	[data-size='completo'] .cc-cuerpo {
		display: block;
	}
	.cc-etiqueta {
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
	.cc-valor {
		font-weight: 600;
	}
	.cc-chip {
		display: inline-block;
		border: 1px solid currentColor;
		border-radius: var(--radius-full);
		padding: 0.05rem 0.5rem;
		font-size: var(--font-caption);
	}
	.cd-key {
		font-weight: 800;
		text-align: right;
		white-space: nowrap;
	}
	.cd-key[data-kind='fecha'] {
		border: 1px solid currentColor;
		padding: 0.25rem 0.5rem;
	}
	.fila-abajo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
	}
	.bi-autor {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--font-caption);
		min-width: 0;
	}
	.bi-avatar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border-radius: var(--radius-full);
		background: var(--color-ink-300);
		font-weight: 700;
	}
	.bc-verbos {
		display: flex;
		gap: 0.4rem;
	}
	.verbo {
		min-height: 32px;
		padding: 0 0.75rem;
		border: 1px solid currentColor;
		border-radius: var(--radius-sm);
	}
	.verbo.elegido {
		background: var(--color-brand);
		border-color: var(--color-brand);
		color: var(--color-paper-raised);
	}
	.bd-conteos {
		margin-left: auto;
		display: flex;
		gap: 0.6rem;
		font-size: var(--font-caption);
		font-variant-numeric: tabular-nums;
	}
	.bd-conteo {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
	.papelito-esqueleto {
		min-height: 180px;
		border-radius: var(--radius-md);
		background: var(--color-ink-200);
	}
	@media (prefers-reduced-motion: reduce) {
		.papelito-zonas,
		.papelito-zonas:hover {
			translate: none;
			rotate: none;
		}
		.borrandose {
			transform: none;
			opacity: 0;
		}
	}
</style>
