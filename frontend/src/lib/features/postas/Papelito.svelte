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

	import PostaPapel from '$lib/features/postas/PostaPapel.svelte';
	import { papelDeCategoria } from '$lib/features/postas/papel';
	import { datoClaveDe, verbosVisibles, renglonesDe } from '$lib/features/postas/papelito';
	import Icono, { type NombreIcono } from '$lib/design-system/primitives/Icono.svelte';
	import { verboResolver, porVencer } from '$lib/domain/posta';
	import { haceRelativo } from '$lib/utils/format';
	import type { Posta } from '$lib/domain/posta';

	// Propósito: el backend manda el nombre del icono de la categoría;
	// acá se mapea al nombre de Icono (desconocido → sin icono).
	const ICONOS: Record<string, NombreIcono> = {
		tag: 'Tag',
		search: 'Search',
		'triangle-alert': 'TriangleAlert',
		'hand-heart': 'HandHeart',
		lightbulb: 'Lightbulb',
		wrench: 'Wrench',
		'map-pin': 'MapPin'
	};

	interface Renglon {
		etiqueta: string;
		valor: string;
	}

	interface Props {
		posta: Posta;
		tamano?: 'mini' | 'tarjeta' | 'completo';
		guardada?: boolean;
		cargando?: boolean;
		borrandose?: boolean;
		errorImagen?: boolean;
		esMia?: boolean;
		misAdhesiones?: string[];
		conteos?: Record<string, number>;
		verbosEtiqueta?: (t: string) => string;
		renglones?: Renglon[];
		datoClave?: { kind: string; texto: string } | null;
		onadherir?: (tipo: string) => void;
		onmas?: () => void;
		onguardar?: () => void;
		oncompartir?: () => void;
		onsilenciar?: () => void;
		onreportar?: () => void;
		oneditar?: () => void;
		onborrar?: () => void;
		onautor?: () => void;
	}

	let {
		posta,
		tamano = 'tarjeta',
		guardada = false,
		cargando = false,
		borrandose = false,
		errorImagen = false,
		esMia = false,
		misAdhesiones = [],
		conteos = {},
		verbosEtiqueta = (t: string) => t,
		renglones = [],
		datoClave = null,
		onadherir,
		onmas,
		onguardar,
		oncompartir,
		onsilenciar,
		onreportar,
		oneditar,
		onborrar,
		onautor
	}: Props = $props();

	// Propósito: el papel manda el color de cinta/pin; la tinta AA la resuelve PostaPapel.
	// Si falla, se usa la tinta base y el papel nunca queda ilegible.
	let par = $derived(papelDeCategoria(posta.categoria));
	let esChinche = $derived((posta.estilo as { borde?: string } | null)?.borde === 'chinche');
	let verbos = $derived(verbosVisibles(posta.categoria));
	let filas = $derived(renglonesDe(renglones));
	let clave = $derived(
		datoClave ??
		datoClaveDe(posta.categoria, {
			precio: posta.precio ?? null,
			moneda: null,
			zona: posta.lugar ?? posta.author_vive_en ?? null
		})
	);
	let menuAbierto = $state(false);
	let detalleUrl = $derived(`/postas/${posta.id}`);
	let sello = $derived(posta.resolved ? verboResolver(posta.categoria).toUpperCase() : porVencer(posta) ? 'VENCE EN 3 DÍAS' : null);

	function parar(e: Event): void {
		e.stopPropagation();
	}
</script>

{#if posta.visibilidad === 'privada' && !esMia}
	<!-- Estado privada: no se dibuja contenido. -->
	<span class="sr-only">Contenido privado</span>
{:else if cargando}
	<div role="status" aria-label="Cargando posta" class="papelito-esqueleto animate-pulse">
		<span class="sr-only">Cargando…</span>
	</div>
{:else}
	<PostaPapel id={posta.id} estilo={posta.estilo} pin={par.cinta} categoria={posta.categoria}>
		<article
			aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
			data-tamano={tamano}
			class="papelito-zonas {esMia ? 'es-mia' : ''} {borrandose ? 'borrandose' : ''} {posta.resolved ? 'resuelta' : ''}"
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
					{#if posta.categoria_icon && ICONOS[posta.categoria_icon]}
						<Icono nombre={ICONOS[posta.categoria_icon]} />
					{/if}
					<span>{posta.categoria.toUpperCase()}</span>
				</p>
				<div class="ad-estado">
					{#if sello}
						<span class="sello dis07-sello">{sello}</span>
					{/if}
					{#if tamano !== 'mini'}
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
						><Icono nombre="Ellipsis" /></button>
						{#if menuAbierto}
							<div role="menu" aria-label="Opciones">
								{#if onguardar}
									{#key String(guardada)}
									<button type="button" role="menuitem" class={guardada ? 'dis07-marcador' : ''} onclick={(e) => { parar(e); onguardar?.(); menuAbierto = false; }}>
										{guardada ? 'Quitar de guardados' : 'Guardar'}
									</button>
									{/key}
								{/if}
								{#if oncompartir}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); oncompartir?.(); menuAbierto = false; }}>Compartir</button>
								{/if}
								{#if onsilenciar}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onsilenciar?.(); menuAbierto = false; }}>
										Silenciar a @{posta.author_username}
									</button>
								{/if}
								{#if onreportar}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onreportar?.(); menuAbierto = false; }}>Reportar</button>
								{/if}
								{#if esMia && oneditar}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); oneditar?.(); menuAbierto = false; }}>Editar</button>
								{/if}
								{#if esMia && onborrar}
									<button type="button" role="menuitem" onclick={(e) => { parar(e); onborrar?.(); menuAbierto = false; }}>Borrar</button>
								{/if}
							</div>
						{/if}
					{/if}
				</div>
			</div>
			<!-- CI foto 4:3 (mini 40×40) + CC texto + CD dato clave. -->
			<div class="fila-centro">
				{#if posta.foto && !errorImagen}
					<img
						class="ci-foto"
						src={posta.foto}
						alt={posta.titulo}
						loading="lazy"
						width={tamano === 'mini' ? 40 : 400}
						height={tamano === 'mini' ? 40 : 300}
					/>
				{:else if posta.foto && errorImagen}
					<div class="ci-foto-error" role="img" aria-label={`La imagen de «${posta.titulo}» no cargó`}><Icono nombre="ImageOff" tamano={24} /></div>
				{/if}
				<div class="cc-texto">
					<a class="cc-titulo" href={detalleUrl} aria-label={`Abrir «${posta.titulo}»`}>
						{posta.titulo}
					</a>
					{#if tamano !== 'mini'}
						<p class="cc-cuerpo">{posta.cuerpo}</p>
						{#each filas as r}
							<p class="cc-renglon"><span class="cc-etiqueta">{r.etiqueta}</span> <span class="cc-valor">{r.valor}</span></p>
						{/each}
						{#if posta.tag}
							<span class="cc-chip">{posta.tag}</span>
						{/if}
					{/if}
				</div>
				{#if clave && clave.kind !== 'nada' && tamano !== 'mini'}
					<p class="cd-clave" data-kind={clave.kind}>{clave.texto}</p>
				{/if}
			</div>
			{#if tamano !== 'mini'}
				<!-- BI autor+lugar + BC verbos + BD conteos. -->
				<div class="fila-abajo">
					<button type="button" class="bi-autor" onclick={(e) => { parar(e); onautor?.(); }} aria-label={`Ver perfil de ${posta.author_username}`}>
						<span class="bi-avatar" aria-hidden="true">{(posta.author_username ?? '?').slice(0, 1).toUpperCase()}</span>
						<span>@{posta.author_username} · {haceRelativo(posta.created_at)}{posta.lugar ?? posta.author_vive_en ? ` · ${posta.lugar ?? posta.author_vive_en}` : ''}</span>
					</button>
					{#key misAdhesiones.join(',')}
					<div class="bc-verbos">
						{#each verbos.primeros as v}
							<button
								type="button"
								class="verbo {misAdhesiones.includes(v) ? 'elegido dis07-sello' : ''}"
								aria-pressed={misAdhesiones.includes(v)}
								onclick={(e) => { parar(e); onadherir?.(v); }}
							>{verbosEtiqueta(v)}</button>
						{/each}
						{#if verbos.hayMas}
							<button type="button" class="verbo mas" onclick={(e) => { parar(e); onmas?.(); }}>Más</button>
						{/if}
					</div>
					{/key}
					{#key Object.values(conteos).reduce((a, b) => a + (b ?? 0), 0)}
					<p class="bd-conteos">
						<span class="bd-conteo"><Icono nombre="MessageCircle" /> {posta.n_mensajes ?? 0}</span>
						<span class="dis07-rodillo">+{Object.values(conteos).reduce((a, b) => a + (b ?? 0), 0)}</span>
						{#if esMia}<span class="bd-conteo"><Icono nombre="Bookmark" /> {posta.n_guardados ?? 0}</span>{/if}
					</p>
					{/key}
				</div>
			{/if}
		</article>
	</PostaPapel>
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
		font-size: 1.2rem;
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
	[data-tamano='mini'] .ci-foto {
		width: 40px;
		height: 40px;
		aspect-ratio: auto;
	}
	[data-tamano='mini'].papelito-zonas,
	.papelito-zonas[data-tamano='mini'] {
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
		font-size: 1.5rem;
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
	[data-tamano='completo'] .cc-cuerpo {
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
	.cd-clave {
		font-weight: 800;
		text-align: right;
		white-space: nowrap;
	}
	.cd-clave[data-kind='fecha'] {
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
