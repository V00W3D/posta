<!--
TYPE: Functional
ROLE: Feed UI-07 — tablón por zonas AI AC AD / CC CD / BC
RESPONSIBILITY: Layout del feed: masthead, tabs+orden, tablón masonry 2×360px, columna 320px, fin/flotante y estados
MAIN OPERATION: Lee ?cat&zona&q&orden&origen de la URL, pagina el feed y preserva el scroll
-->
<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component Page
	 * @description Feed UI-07: AI título+regla, AC Todo·Siguiendo+orden, AD
	 * Publicar de cabecera; CC tablón masonry con píldora de nuevas; CD
	 * Filtros/Zonas/Cajas; BC fin o spinner + flotante ↑; hoja Filtros en
	 * celular, sugerencias tras la 5.ª, scroll preservado, fotos con
	 * proporción reservada por Papelito (4:3).
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { zonas } from '$lib/stores/zonas.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import TiendaCard from '$lib/features/world/TiendaCard.svelte';
	import PostaForm from '$lib/features/postas/PostaForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import type { Posta } from '$lib/domain/posta';
	import type { Parcela } from '$lib/features/world/api';
	import { buildFeedQuery, contarFiltros, parseFeedQuery, zonasActivas } from './filtros';

	const LIMITE = 20;
	const SCROLL_KEY = 'posta-feed-scroll';
	// Tienda: vista compacta de ventas+servicios (grilla densa).
	const TIENDA_CATS = ['venta_oferta', 'servicio'];

	let feed: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let formAbierto = $state(false);
	let hojaFiltros = $state(false);
	let mostrarArriba = $state(false);
	let nuevas = $state<Posta[]>([]);
	let sugeridas: Parcela[] = $state([]);
	let ultimoId: string | null = $state(null);
	let centinela: HTMLDivElement | null = $state(null);

	// Propósito: ?cat=&zona=&q=&orden=&origen= filtran en el backend
	// (buscarPostas); ?publicar=1 abre el modal (botón de la cabecera).
	let fq = $derived(parseFeedQuery(page.url.searchParams));
	// Propósito: la pestaña Tienda equivale al filtro de esas 2 categorías.
	let esTienda = $derived(
		fq.cats.length === TIENDA_CATS.length && TIENDA_CATS.every((c) => fq.cats.includes(c))
	);
	let nFiltros = $derived(contarFiltros(fq));
	let hayFiltros = $derived(nFiltros > 0);
	let zonasTop = $derived(zonasActivas(feed));

	$effect(() => {
		void fq.cats.join(',');
		void fq.zona;
		void fq.q;
		void fq.orden;
		void fq.origen;
		void cargarFeed(true);
	});

	// Propósito: cambia filtros/orden preservando el resto de la URL.
	function irFeed(parche: Record<string, string | undefined>) {
		void goto(buildFeedQuery(page.url.searchParams, parche));
	}

	function limpiarFiltros() {
		irFeed({ cat: undefined, zona: undefined, q: undefined });
	}

	function toggleCat(slug: string) {
		const set = new Set(fq.cats);
		if (set.has(slug)) set.delete(slug);
		else set.add(slug);
		const cats = [...set];
		irFeed({ cat: cats.length ? cats.join(',') : undefined });
	}

	// Propósito: trae un lote del feed global y lo acumula; hay más mientras
	// el lote venga lleno (el backend no devuelve total en el body).
	async function cargarFeed(desdeCero = false) {
		const offset = desdeCero ? 0 : feed.length;
		if (desdeCero) {
			cargando = true;
			errorFeed = null;
		} else trayendoMas = true;
		try {
			const lote = await worldApi.feed(LIMITE, offset, {
				...(fq.zona ? { zona: fq.zona } : {}),
				...(fq.cats.length ? { categoria: fq.cats.join(',') } : {}),
				...(fq.q ? { q: fq.q } : {}),
				...(fq.origen === 'siguiendo' ? { origen: 'siguiendo' as const } : {}),
				orden: fq.orden
			});
			feed = desdeCero ? lote : [...feed, ...lote];
			hayMas = lote.length === LIMITE;
			if (desdeCero) {
				ultimoId = lote[0]?.id ?? null;
				nuevas = [];
				// Scroll preservado al volver desde un detalle.
				const guardado = sessionStorage.getItem(SCROLL_KEY);
				if (guardado) {
					sessionStorage.removeItem(SCROLL_KEY);
					requestAnimationFrame(() => window.scrollTo(0, Number(guardado) || 0));
				}
			}
		} catch (e) {
			errorFeed = e instanceof Error ? e.message : caida('cargar el feed');
		} finally {
			cargando = false;
			trayendoMas = false;
		}
	}

	// Propósito: píldora "↑ N postas nuevas" sin mover la lista; al tocarla
	// se anteponen. Falla si: el intervalo sigue con la pestaña oculta.
	async function revisarNuevas() {
		if (document.hidden || cargando || !ultimoId) return;
		try {
			const lote = await worldApi.feed(5, 0, {
				...(fq.zona ? { zona: fq.zona } : {}),
				...(fq.cats.length ? { categoria: fq.cats.join(',') } : {}),
				...(fq.q ? { q: fq.q } : {}),
				orden: fq.orden
			});
			const idx = lote.findIndex((p) => p.id === ultimoId);
			const frescas = idx < 0 ? lote : lote.slice(0, idx);
			if (frescas.length) nuevas = [...frescas, ...nuevas].slice(0, 20);
		} catch {
			// Silencioso: el feed visible sigue válido.
		}
	}

	function verNuevas() {
		feed = [...nuevas, ...feed];
		ultimoId = nuevas[0]?.id ?? ultimoId;
		nuevas = [];
		window.scrollTo({ top: 0 });
	}

	// Propósito: tras guardar/desguardar se refleja el toggle sin perder scroll.
	function trasGuardar(id: string) {
		feed = feed.map((p) =>
			p.id === id
				? { ...p, guardada: !p.guardada, n_guardados: Math.max(0, (p.n_guardados ?? 0) + (p.guardada ? -1 : 1)) }
				: p
		);
	}

	function trasCrear() {
		formAbierto = false;
		toast.show('success', '¡Posta publicada!');
		irFeed({ publicar: undefined });
		void cargarFeed(true);
	}

	async function publicar() {
		if (!session.autenticado) {
			sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
			await goto('/login?redirect=/feed');
			return;
		}
		formAbierto = true;
	}

	function irDetalle(id: string) {
		sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
		void goto(`/postas/${id}`);
	}

	async function seguirCaja(username: string) {
		if (!session.autenticado) {
			await goto('/login?redirect=/feed');
			return;
		}
		try {
			await worldApi.seguirA(username);
			toast.show('success', `Ahora seguís a @${username}`);
			sugeridas = sugeridas.filter((s) => s.username !== username);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('seguir'));
		}
	}

	let observador: IntersectionObserver | null = null;
	let intervalo: ReturnType<typeof setInterval> | null = null;

	onMount(() => {
		void categorias.load();
		void zonas.load();
		worldApi.sugerencias().then((s) => {
			sugeridas = s.slice(0, 3);
		});
		if (page.url.searchParams.get('publicar') === '1' && session.autenticado) formAbierto = true;
		const alScroll = () => {
			mostrarArriba = window.scrollY > window.innerHeight * 1.5;
		};
		window.addEventListener('scroll', alScroll, { passive: true });
		observador = new IntersectionObserver(
			(entradas) => {
				if (entradas[0]?.isIntersecting && hayMas && !cargando && !trayendoMas && !errorFeed) {
					void cargarFeed(false);
				}
			},
			{ rootMargin: '320px' }
		);
		if (centinela) observador.observe(centinela);
		intervalo = setInterval(() => void revisarNuevas(), 60000);
		return () => {
			window.removeEventListener('scroll', alScroll);
			observador?.disconnect();
			if (intervalo) clearInterval(intervalo);
		};
	});

	$effect(() => {
		if (centinela && observador) observador.observe(centinela);
	});

	function cerrarForm() {
		formAbierto = false;
		irFeed({ publicar: undefined });
	}
</script>

<svelte:head><title>Feed — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-6xl px-3 pb-24 lg:pb-8">
	<!-- AI · AC · AD -->
	<div data-cabecera-contenido class="flex flex-wrap items-end justify-between gap-3 pt-4">
		<div>
			<h1 class="font-display text-3xl font-black tracking-tight text-ink-900">FEED</h1>
			<div class="masthead-regla mt-1 h-[3px] w-24 bg-brand" aria-hidden="true"></div>
		</div>
		<nav aria-label="Origen del feed" class="flex items-center gap-4">
			<div role="tablist" aria-label="Origen" class="flex gap-4">
				<button
					type="button"
					role="tab"
					aria-selected={fq.origen === 'todo' ? 'true' : 'false'}
					class="min-h-[44px] border-b-[3px] px-1 font-display text-lg font-bold {fq.origen === 'todo'
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-600 hover:text-ink-900'}"
					onclick={() => irFeed({ origen: undefined })}>Todo</button
				>
				<button
					type="button"
					role="tab"
					aria-selected={fq.origen === 'siguiendo' ? 'true' : 'false'}
					class="min-h-[44px] border-b-[3px] px-1 font-display text-lg font-bold {fq.origen === 'siguiendo'
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-600 hover:text-ink-900'}"
					onclick={() => irFeed({ origen: 'siguiendo' })}>Siguiendo</button
				>
				<button
					type="button"
					role="tab"
					aria-selected={esTienda ? 'true' : 'false'}
					class="min-h-[44px] border-b-[3px] px-1 font-display text-lg font-bold {esTienda
						? 'border-brand text-ink-900'
						: 'border-transparent text-ink-600 hover:text-ink-900'}"
					onclick={() => irFeed({ cat: TIENDA_CATS.join(','), origen: undefined })}>Tienda</button
				>
			</div>
			<label class="flex items-center gap-1 text-body text-ink-700">
				<span class="sr-only">Orden</span>
				<select
					aria-label="Orden del feed"
					value={fq.orden}
					onchange={(e) => irFeed({ orden: (e.currentTarget as HTMLSelectElement).value })}
					class="min-h-[44px] border border-ink-300 bg-paper-raised px-2"
				>
					<option value="nuevas">Más nuevas</option>
					<option value="vencen-pronto">Vencen pronto</option>
				</select>
			</label>
		</nav>
		<Button variant="brand" onclick={publicar}>Publicar</Button>
	</div>

	<!-- Hoja Filtros en celular -->
	<div class="mt-3 lg:hidden">
		<Button variant="secondary" onclick={() => (hojaFiltros = true)}>
			Filtros{nFiltros ? ` (${nFiltros})` : ''}
		</Button>
	</div>

	<div class="mt-4 flex items-start gap-6">
		<!-- CC: tablón -->
		<main aria-label="Tablón del feed" class="min-w-0 flex-1">
			{#if nuevas.length}
				<div class="sticky top-2 z-mapa-overlay mb-2 flex justify-center">
					<button
						type="button"
						onclick={verNuevas}
						class="min-h-[44px] rounded-full bg-ink-900 px-4 font-bold text-white shadow"
						aria-live="polite"
					>
						<Icono nombre="ArrowUp" /> {nuevas.length} {nuevas.length === 1 ? 'posta nueva' : 'postas nuevas'}
					</button>
				</div>
			{/if}
			{#if cargando}
				<div class="tablon" aria-busy="true" aria-label="Cargando postas">
					{#each [0, 1, 2, 3] as i (i)}
						<div class="papelito-skel" aria-hidden="true"><div class="skel-foto"></div><div class="skel-lin"></div><div class="skel-lin corta"></div></div>
					{/each}
				</div>
			{:else if fq.origen === 'siguiendo' && !session.autenticado}
				<div class="border border-ink-300 bg-paper-raised p-8 text-center">
					<IlustracionVacio nombre="candado" />
					<p class="mt-2 font-display text-lg font-bold text-ink-900">Ingresá para ver lo de tu gente.</p>
					<div class="mt-4 flex justify-center">
						<Button variant="brand" onclick={() => goto('/login?redirect=/feed?origen=siguiendo')}>Ingresar</Button>
					</div>
				</div>
			{:else}
				<EstadoVista
					cargando={false}
					error={errorFeed}
					vacio={feed.length === 0}
					ilustracion="papelitos"
					tituloVacio={hayFiltros
						? 'Nada con esos filtros.'
						: fq.origen === 'siguiendo'
							? 'Todavía no seguís a nadie.'
							: 'Todavía no hay papelitos por acá. ¿Publicás el primero?'}
					textoVacio={hayFiltros
						? 'Probá quitar filtros o buscar otra palabra.'
						: fq.origen === 'siguiendo'
							? 'Seguí cajas para ver sus postas acá.'
							: 'Cuando la gente publique, lo vas a ver en tu tablón.'}
					etiquetaAccionVacio={hayFiltros ? 'Quitar filtros' : 'Publicar'}
					onaccionVacio={hayFiltros ? limpiarFiltros : publicar}
					onreintentar={() => cargarFeed(true)}
				>
					{#snippet children()}
						{#if fq.origen === 'siguiendo' && feed.length === 0}
							<div class="mb-4 grid gap-2 sm:grid-cols-3">
								{#each sugeridas as s (s.username)}
									<div class="border border-ink-300 bg-paper-raised p-3">
										<p class="font-bold text-ink-900">@{s.username}</p>
										<Button variant="secondary" onclick={() => seguirCaja(s.username)}>Seguir</Button>
									</div>
								{/each}
							</div>
							<div class="mb-4 flex justify-center">
								<Button variant="ghost" onclick={() => goto('/mapa')}>Explorar el mapa</Button>
							</div>
						{/if}
						{#if esTienda}
							<div class="tienda-grid">
								{#each feed as p (p.id)}
									<TiendaCard posta={p} />
								{/each}
							</div>
						{:else}
						<div class="tablon">
							{#each feed as p, i (p.id)}
								<article class="tablon-item">
									<button type="button" class="sr-only" onclick={() => irDetalle(p.id)}>Abrir «{p.titulo}»</button>
									<FeedCard posta={p} onresolver={() => cargarFeed(true)} onguardar={() => trasGuardar(p.id)} />
								</article>
								{#if i === 4 && sugeridas.length}
									<aside class="tablon-item sugerencias-movil" aria-label="Cajas para seguir">
										<p class="mb-2 font-display font-bold text-ink-900">Cajas para seguir</p>
										{#each sugeridas as s (s.username)}
											<div class="mb-2 flex items-center justify-between gap-2 border border-ink-300 bg-paper-raised p-2">
												<span class="truncate text-body font-bold text-ink-900">@{s.username}</span>
												<Button variant="secondary" onclick={() => seguirCaja(s.username)}>Seguir</Button>
											</div>
										{/each}
									</aside>
								{/if}
							{/each}
						</div>
						{/if}
						<!-- BC -->
						<div class="mt-6 text-center" aria-live="polite">
							{#if trayendoMas}
								<p class="text-body text-ink-600" role="status">Cargando más papelitos…</p>
							{:else if !hayMas && feed.length}
								<p class="text-body text-ink-600">Ya viste todo por hoy</p>
							{/if}
							<div bind:this={centinela} aria-hidden="true" class="h-1"></div>
						</div>
					{/snippet}
				</EstadoVista>
			{/if}
		</main>

		<!-- CD -->
		<aside aria-label="Filtros y sugerencias" class="hidden w-80 shrink-0 lg:block">
			<section aria-labelledby="t-filtros" class="border border-ink-300 bg-paper-raised p-4">
				<h2 id="t-filtros" class="font-display font-bold text-ink-900">Filtros</h2>
				<form
					role="search"
					aria-label="Filtros del feed"
					class="mt-2 flex flex-col gap-2"
					onsubmit={(e) => {
						e.preventDefault();
						const datos = new FormData(e.currentTarget);
						irFeed({
							q: String(datos.get('q') ?? '').trim() || undefined,
							zona: String(datos.get('zona') ?? '').trim() || undefined
						});
					}}
				>
					<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
						Buscar
						<input type="search" name="q" value={fq.q} placeholder="Título o cuerpo…" class="min-h-[44px] border border-ink-300 bg-paper px-3 font-normal" />
					</label>
					<div>
						<p class="text-body font-bold text-ink-900">Categorías</p>
						<div class="mt-1 flex flex-wrap gap-1">
							{#each categorias.list as c (c.slug)}
								<button
									type="button"
									aria-pressed={fq.cats.includes(c.slug) ? 'true' : 'false'}
									title={c.label_es}
									onclick={() => toggleCat(c.slug)}
									class="min-h-[44px] border px-2 text-body {fq.cats.includes(c.slug)
										? 'border-ink-900 bg-ink-900 text-white'
										: 'border-ink-300 bg-paper text-ink-900'}"
									style={fq.cats.includes(c.slug) ? '' : `border-left: 4px solid ${c.accent_hex ?? 'var(--color-ink-300)'}`}
								>
									{c.label_es}
								</button>
							{/each}
						</div>
					</div>
					<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
						Zona
						<input type="search" name="zona" value={fq.zona} list="zonas-feed" placeholder="Buscar zona…" class="min-h-[44px] border border-ink-300 bg-paper px-3 font-normal" />
						<datalist id="zonas-feed">
							{#each zonas.list as z (z.code)}<option value={z.code}>{z.name}</option>{/each}
						</datalist>
					</label>
					<div class="flex gap-2">
						<Button variant="secondary" type="submit">Filtrar</Button>
						{#if hayFiltros}<Button variant="ghost" type="button" onclick={limpiarFiltros}>Limpiar</Button>{/if}
					</div>
				</form>
			</section>
			<section aria-labelledby="t-zonas" class="mt-4 border border-ink-300 bg-paper-raised p-4">
				<h2 id="t-zonas" class="font-display font-bold text-ink-900">Zonas activas</h2>
				{#if zonasTop.length}
					<ul class="mt-2 flex flex-col gap-1">
						{#each zonasTop as z (z.zona)}
							<li>
								<button type="button" onclick={() => irFeed({ zona: z.zona })} class="flex min-h-[44px] w-full items-center justify-between gap-2 px-2 text-left text-body hover:bg-paper">
									<span class="font-bold text-ink-900">{zonas.nombreDe(z.zona) ?? z.zona}</span>
									<span class="text-ink-600 tabular-nums">{z.n} hoy</span>
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-2 text-body text-ink-600">Sin actividad por zona todavía.</p>
				{/if}
			</section>
			<section aria-labelledby="t-cajas" class="mt-4 border border-ink-300 bg-paper-raised p-4">
				<h2 id="t-cajas" class="font-display font-bold text-ink-900">Cajas para seguir</h2>
				{#if sugeridas.length}
					<ul class="mt-2 flex flex-col gap-2">
						{#each sugeridas as s (s.username)}
							<li class="flex items-center justify-between gap-2">
								<span class="truncate text-body font-bold text-ink-900">@{s.username}</span>
								<Button variant="secondary" onclick={() => seguirCaja(s.username)}>Seguir</Button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-2 text-body text-ink-600">Sin sugerencias por ahora.</p>
				{/if}
			</section>
		</aside>
	</div>

	<!-- Hoja Filtros móvil -->
	<Modal bind:open={hojaFiltros} title="Filtros" onclose={() => (hojaFiltros = false)}>
		<form
			class="flex flex-col gap-3"
			onsubmit={(e) => {
				e.preventDefault();
				const datos = new FormData(e.currentTarget);
				irFeed({
					q: String(datos.get('q') ?? '').trim() || undefined,
					zona: String(datos.get('zona') ?? '').trim() || undefined
				});
				hojaFiltros = false;
			}}
		>
			<label class="flex flex-col gap-1 font-bold">Buscar<input type="search" name="q" value={fq.q} class="min-h-[44px] border border-ink-300 px-3 font-normal" /></label>
			<label class="flex flex-col gap-1 font-bold">Zona<input type="search" name="zona" value={fq.zona} class="min-h-[44px] border border-ink-300 px-3 font-normal" /></label>
			<div class="flex flex-wrap gap-1">
				{#each categorias.list as c (c.slug)}
					<button type="button" aria-pressed={fq.cats.includes(c.slug) ? 'true' : 'false'} onclick={() => toggleCat(c.slug)} class="min-h-[44px] border px-2 {fq.cats.includes(c.slug) ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-300'}">{c.label_es}</button>
				{/each}
			</div>
			<div class="flex gap-2">
				<Button variant="brand" type="submit">Aplicar{nFiltros ? ` (${nFiltros})` : ''}</Button>
				<Button variant="ghost" type="button" onclick={() => { limpiarFiltros(); hojaFiltros = false; }}>Limpiar</Button>
			</div>
		</form>
	</Modal>

	<Modal bind:open={formAbierto} title="Nueva posta" onclose={cerrarForm}>
		<PostaForm oncreated={trasCrear} oncancel={cerrarForm} />
	</Modal>

	{#if mostrarArriba}
		<button
			type="button"
			aria-label="Volver arriba"
			onclick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
			class="fixed right-4 bottom-20 z-mapa-overlay flex h-11 w-11 items-center justify-center rounded-full bg-ink-900 text-xl font-black text-white shadow-lg lg:bottom-6"
		><Icono nombre="ArrowUp" /></button
		>
	{/if}
</div>

<style>
	.tablon {
		background-color: color-mix(in srgb, var(--color-corcho) 8%, transparent);
		columns: 2 360px;
		column-gap: 16px;
		padding: 16px;
	}
	@media (max-width: 1023px) {
		.tablon { columns: 1; }
	}
	.tablon-item {
		break-inside: avoid;
		margin-bottom: 16px;
	}
	.tienda-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
		padding: 16px;
	}
	@media (min-width: 640px) {
		.tienda-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	}
	@media (min-width: 1024px) {
		.tienda-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
	}
	@media (min-width: 1440px) {
		.tienda-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
	}
	.sugerencias-movil { display: none; }
	@media (max-width: 1023px) {
		.sugerencias-movil { display: block; }
	}
	.papelito-skel {
		break-inside: avoid;
		margin-bottom: 16px;
		border: 1px solid var(--color-ink-300);
		background: var(--color-paper-raised);
		padding: 12px;
	}
	.skel-foto, .skel-lin {
		background: linear-gradient(90deg, var(--color-ink-200) 25%, var(--color-ink-100) 50%, var(--color-ink-200) 75%);
		background-size: 200% 100%;
		animation: skel-pulso 1.2s ease-in-out infinite;
	}
	.skel-foto { aspect-ratio: 4 / 3; }
	.skel-lin { height: 12px; margin-top: 8px; }
	.skel-lin.corta { width: 70%; }
	@keyframes skel-pulso {
		from { background-position: 200% 0; }
		to { background-position: -200% 0; }
	}
	@media (prefers-reduced-motion: reduce) {
		.skel-foto, .skel-lin { animation: none; }
	}
</style>
