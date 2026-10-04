<!--
TYPE: Functional
ROLE: Feed UI-07 — tablón AI AC AD / CC CD / BC
RESPONSIBILITY: Layout del feed: masthead, tabs+orden, tablón masonry 2×360px, columna 320px, fin/flotante y estados
MAIN OPERATION: Lee ?cat&q&orden&origen de la URL, pagina el feed y preserva el scroll
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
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
	import { categorias } from '$lib/stores/categories.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import TiendaCard from '$lib/features/world/StoreCard.svelte';
	import PostForm from '$lib/features/posts/PostForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import CategoryBar from '$lib/design-system/primitives/CategoryBar.svelte';
	import type { IconName } from '$lib/design-system/primitives/Icon.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { Post } from '$lib/domain/post';
	import type { Parcela } from '$lib/features/world/api';
	import { buildFeedQuery, consumirScroll, contarFiltros, guardarScroll, parseFeedQuery } from './filtros';

	const LIMITE = 20;

	// Propósito: ítems de la barra de categorías (DIS-28 + UI-41): Siguiendo
	// primero con sesión, luego las 7 del catálogo con su cinta.
	// Qué falla si: el catálogo no cargó (lista vacía). Efecto: barra mínima.
	const ICONOS_CATEGORIA: Record<string, IconName> = {
		venta_oferta: 'Tag',
		objetos_perdidos: 'Search',
		alerta_reporte: 'TriangleAlert',
		ayuda_mutua: 'HandHeart',
		propuesta: 'Lightbulb',
		servicio: 'Wrench',
		lugares: 'MapPin'
	};
	let itemsBarra = $derived(
		[
			...(session.getAutenticado()
				? [{ slug: 'siguiendo', label: 'Siguiendo', icon: 'Users' as const, ribbon: '#1e1c18' }]
				: []),
			...Object.keys(ICONOS_CATEGORIA).map((slug) => ({
				slug,
				label: categorias.etiquetaDe(slug),
				icon: ICONOS_CATEGORIA[slug]!,
				ribbon: categorias.acentoDe(slug)
			}))
		]
	);
	// Tienda: vista compacta de ventas+servicios (grilla densa).
	const TIENDA_CATS = ['venta_oferta', 'servicio'];

	let feed: Post[] = $state([]);
	let loading = $state(true);
	let fetchingMore = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let formAbierto = $state(false);
	let hojaFiltros = $state(false);
	let mostrarArriba = $state(false);
	let nuevas = $state<Post[]>([]);
	let sugeridas: Parcela[] = $state([]);
	let ultimoId: string | null = $state(null);
	let centinela: HTMLDivElement | null = $state(null);
	// Tope DIS-14: páginas cargadas solas desde la última pausa.
	let autos = $state(0);
	let pausado = $derived(hayMas && autos >= 3);

	// Propósito: ?cat=&q=&orden=&origen= filtran en el backend
	// (buscarPostas); ?publicar=1 abre el modal (botón de la cabecera).
	let fq = $derived(parseFeedQuery(page.url.searchParams));
	// Propósito: la pestaña Tienda equivale al filtro de esas 2 categorías.
	let esTienda = $derived(
		fq.cats.length === TIENDA_CATS.length && TIENDA_CATS.every((c) => fq.cats.includes(c))
	);
	let nFiltros = $derived(contarFiltros(fq));
	let hayFiltros = $derived(nFiltros > 0);

	// Propósito: selección de la barra (DIS-28 + UI-41) desde la URL.
	// Qué falla si: la URL trae 2 categorías (muestra la primera). Efecto: filtro simple.
	let seleccionadoBarra: string | null = $derived(
		fq.origen === 'siguiendo' ? 'siguiendo' : (fq.cats[0] ?? null)
	);
	const elegirBarra = (slug: string | null): void => {
		if (slug === 'siguiendo') irFeed({ origen: 'siguiendo', cat: undefined });
		else irFeed({ cat: slug ?? undefined, origen: undefined });
	};

	$effect(() => {
		void fq.cats.join(',');
		void fq.q;
		void fq.orden;
		void fq.origen;
		void cargarFeed(true);
	});

	// Propósito: cambia filtros/orden preservando el resto de la URL.
	const irFeed = (parche: Record<string, string | undefined>) => {
		void goto(buildFeedQuery(page.url.searchParams, parche));
	}

	const limpiarFiltros = () => {
		irFeed({ cat: undefined, q: undefined });
	}

	const toggleCat = (slug: string) => {
		const set = new Set(fq.cats);
		if (set.has(slug)) set.delete(slug);
		else set.add(slug);
		const cats = [...set];
		irFeed({ cat: cats.length ? cats.join(',') : undefined });
	}

	// Propósito: trae un lote del feed global y lo acumula; hay más mientras
	// el lote venga lleno (el backend no devuelve total en el body).
	const cargarFeed = async (desdeCero = false) => {
		const offset = desdeCero ? 0 : feed.length;
		if (desdeCero) {
			loading = true;
			errorFeed = null;
			autos = 0;
		} else fetchingMore = true;
		try {
			const lote = await worldApi.feed(LIMITE, offset, {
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
				// Scroll preservado al volver desde un detalle (CA-UI-07-02).
				const guardado = consumirScroll(sessionStorage);
				if (guardado !== null) {
					requestAnimationFrame(() => window.scrollTo(0, guardado));
				}
			}
		} catch (e) {
			errorFeed = e instanceof Error ? e.message : caida('cargar el feed');
		} finally {
			loading = false;
			fetchingMore = false;
		}
	}

	// Propósito: píldora "↑ N postas nuevas" sin mover la lista; al tocarla
	// se anteponen. Falla si: el intervalo sigue con la pestaña oculta.
	const revisarNuevas = async () => {
		if (document.hidden || loading || !ultimoId) return;
		try {
			const lote = await worldApi.feed(5, 0, {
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

	const verNuevas = () => {
		feed = [...nuevas, ...feed];
		ultimoId = nuevas[0]?.id ?? ultimoId;
		nuevas = [];
		window.scrollTo({ top: 0 });
	}

	// Propósito: tras guardar/desguardar se refleja el toggle sin perder scroll.
	const trasGuardar = (id: string) => {
		feed = feed.map((p) =>
			p.id === id
				? { ...p, guardada: !p.guardada, n_guardados: Math.max(0, (p.n_guardados ?? 0) + (p.guardada ? -1 : 1)) }
				: p
		);
	}

	const trasCrear = () => {
		formAbierto = false;
		toast.show('success', '¡Posta publicada!');
		irFeed({ publicar: undefined });
		void cargarFeed(true);
	}

	const publicar = async () => {
		if (!session.getAutenticado()) {
			guardarScroll(sessionStorage, window.scrollY);
			await goto('/login?redirect=/feed');
			return;
		}
		formAbierto = true;
	}

	const irDetalle = (id: string) => {
		guardarScroll(sessionStorage, window.scrollY);
		void goto(`/postas/${id}`);
	}

	const seguirCaja = async (username: string) => {
		if (!session.getAutenticado()) {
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
		worldApi.sugerencias().then((s) => {
			sugeridas = s.slice(0, 3);
		});
		if (page.url.searchParams.get('publicar') === '1' && session.getAutenticado()) formAbierto = true;
		const alScroll = () => {
			mostrarArriba = window.scrollY > window.innerHeight * 1.5;
		};
		window.addEventListener('scroll', alScroll, { passive: true });
		observador = new IntersectionObserver(
			(entradas) => {
				if (entradas[0]?.isIntersecting && hayMas && !pausado && !loading && !fetchingMore && !errorFeed) {
					autos += 1;
					void cargarFeed(false);
				}
			},
			{ rootMargin: '600px' }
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

	const cerrarForm = () => {
		formAbierto = false;
		irFeed({ publicar: undefined });
	}
</script>

<svelte:head><title>Feed — Posta</title></svelte:head>

<!-- Feed centrado en su token; a ≥1280px suma el riel de 20rem (DIS-32) -->
<div class="mx-auto w-full max-w-feed px-3 pb-16 lg:pb-8 xl:max-w-[calc(47.5rem+1.5rem+20rem)]">
	<!-- AI · AC · AD -->
	<div data-cabecera-contenido class="pt-4">
		<h1 class="sr-only">Feed</h1>
		<CategoryBar items={itemsBarra} selected={seleccionadoBarra} onSelect={elegirBarra} />
		<div class="mt-2 flex flex-wrap items-center justify-between gap-3">
			<nav aria-label="Orden del feed" class="flex items-center gap-4">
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
	</div>

	<!-- Hoja Filtros en celular -->
	<div class="mt-3 xl:hidden">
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
						class="min-h-[44px]  bg-ink-900 px-4 font-bold text-white shadow"
						aria-live="polite"
					>
						<Icon name="ArrowUp" /> {nuevas.length} {nuevas.length === 1 ? 'posta nueva' : 'postas nuevas'}
					</button>
				</div>
			{/if}
			{#if loading}
				<div class="tablon" aria-busy="true" aria-label="Cargando postas">
					{#each [0, 1, 2, 3] as i (i)}
						<div class="papelito-skel" aria-hidden="true"><div class="skel-foto"></div><div class="skel-lin"></div><div class="skel-lin corta"></div></div>
					{/each}
				</div>
			{:else if fq.origen === 'siguiendo' && !session.getAutenticado()}
				<div class="border border-ink-300 bg-paper-raised p-8 text-center">
					<Icon name="Lock" tamano={24} />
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
					titleVacio={hayFiltros
						? 'Nada con esos filtros.'
						: fq.origen === 'siguiendo'
							? 'Todavía no seguís a nadie.'
							: 'Todavía no hay papelitos por acá. ¿Publicás el primero?'}
					textVacio={hayFiltros
						? 'Probá quitar filtros o buscar otra palabra.'
						: fq.origen === 'siguiendo'
							? 'Seguí cajas para ver sus postas acá.'
							: 'Cuando la gente publique, lo vas a ver en tu tablón.'}
					etiquetaActionVacio={hayFiltros ? 'Quitar filtros' : 'Publicar'}
					onactionVacio={hayFiltros ? limpiarFiltros : publicar}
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
								<Button variant="ghost" onclick={() => goto('/mapa')}>Ir al mapa</Button>
							</div>
						{/if}
						{#if esTienda}
							<div class="tienda-grid">
								{#each feed as p (p.id)}
									<TiendaCard post={p} />
								{/each}
							</div>
						{:else}
						<div class="tablon">
							{#each feed as p, i (p.id)}
								<article class="tablon-item">
									<button type="button" class="sr-only" onclick={() => irDetalle(p.id)}>Abrir «{p.titulo}»</button>
									<FeedCard post={p} onresolver={() => cargarFeed(true)} onguardar={() => trasGuardar(p.id)} />
								</article>
								{#if i === 4 && sugeridas.length}
									<aside class="tablon-item sugerencias-movil" aria-label="Cuentas para seguir">
										<p class="mb-2 font-display font-bold text-ink-900">Cuentas para seguir</p>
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
							{#if fetchingMore}
								<p class="text-body text-ink-600" role="status">Cargando más papelitos…</p>
							{:else if pausado && feed.length}
								<Button
									variant="secondary"
									onclick={() => {
										autos = 0;
										void cargarFeed(false);
									}}>Ver más</Button
								>
							{:else if !hayMas && feed.length}
								<p class="text-body text-ink-600">Ya viste todo por hoy</p>
							{/if}
							<div bind:this={centinela} aria-hidden="true" class="h-1"></div>
						</div>
					{/snippet}
				</EstadoVista>
			{/if}
		</main>

		<!-- CD: riel de 20rem solo con pantalla ≥1280px (DIS-32) -->
		<aside aria-label="Filtros y sugerencias" class="hidden w-80 shrink-0 xl:block">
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
							q: String(datos.get('q') ?? '').trim() || undefined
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
							{#each categorias.getList() as c (c.slug)}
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
					<div class="flex gap-2">
						<Button variant="secondary" type="submit">Filtrar</Button>
						{#if hayFiltros}<Button variant="ghost" type="button" onclick={limpiarFiltros}>Limpiar</Button>{/if}
					</div>
				</form>
			</section>
			<section aria-labelledby="t-cajas" class="mt-4 border border-ink-300 bg-paper-raised p-4">
				<h2 id="t-cajas" class="font-display font-bold text-ink-900">Cuentas para seguir</h2>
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
					q: String(datos.get('q') ?? '').trim() || undefined
				});
				hojaFiltros = false;
			}}
		>
			<label class="flex flex-col gap-1 font-bold">Buscar<input type="search" name="q" value={fq.q} class="min-h-[44px] border border-ink-300 px-3 font-normal" /></label>
			<div class="flex flex-wrap gap-1">
				{#each categorias.getList() as c (c.slug)}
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
		<PostForm onCreated={trasCrear} onCancel={cerrarForm} />
	</Modal>

	{#if mostrarArriba}
		<button
			type="button"
			aria-label="Volver arriba"
			onclick={() => {
				const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
				window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
			}}
			class="fixed right-4 bottom-20 z-mapa-overlay flex h-11 w-11 items-center justify-center  bg-ink-900 text-xl font-black text-white shadow-lg lg:bottom-6"
		><Icon name="ArrowUp" /></button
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
	.sugerencias-movil { display: none; }
	@media (max-width: 1279px) {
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
