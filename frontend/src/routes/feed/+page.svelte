<!--
TYPE: Functional
ROLE: Feed UI-07 — tablón AI AC AD / CC CD / BC
RESPONSIBILITY: Layout del feed: masthead, tabs+orden, tablón masonry 2×360px, columna 320px, fin/flotante y estados
MAIN OPERATION: Lee ?prop&q&orden&origen de la URL, pagina el feed y preserva el scroll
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
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import TiendaCard from '$lib/features/world/StoreCard.svelte';
	import PostExpandido from './PostExpandido.svelte';
	import PostForm from '$lib/features/posts/PostForm.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Menu from '$lib/design-system/primitives/Menu.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import type { Post } from '$lib/domain/post';
	import type { AccountSuggestion } from '$lib/features/world/api';
	import { buildFeedQuery, consumeScroll, contarFiltros, saveScroll, parseFeedQuery } from './filtros';
	import { iconForProperty } from '$lib/features/posts/category-icons';
	import { propertyLabel } from '$lib/features/posts/note-palette';

	const LIMITE = 20;

	/** Leyenda mínima de la iconografía pura de propiedades (UI-52). */
	const LEYENDA_PROPS = ['mercado', 'ayuda', 'aviso', 'dialogo'];

	// Tienda: vista compacta de la propiedad mercado (antes ventas+servicios).
	const TIENDA_PROP = 'mercado';

	let feed: Post[] = $state([]);
	let loading = $state(true);
	let fetchingMore = $state(false);
	let hayMas = $state(true);
	let errorFeed: string | null = $state(null);
	let formAbierto = $state(false);
	let mostrarArriba = $state(false);
	let nuevas = $state<Post[]>([]);
	let sugeridas: AccountSuggestion[] = $state([]);
	let ultimoId: string | null = $state(null);
	let centinela: HTMLDivElement | null = $state(null);
	// Tope DIS-14: páginas cargadas solas desde la última pausa.
	let autos = $state(0);
	let pausado = $derived(hayMas && autos >= 3);

	// Propósito: ?prop=&q=&orden=&origen= filtran en el backend
	// (buscarPostas); ?publicar=1 abre el modal (botón de la cabecera).
	let fq = $derived(parseFeedQuery(page.url.searchParams));
	// Propósito: la pestaña Tienda equivale a la propiedad mercado.
	let esTienda = $derived(fq.prop === TIENDA_PROP);
	let nFiltros = $derived(contarFiltros(fq));
	let hayFiltros = $derived(nFiltros > 0);
	// Propósito: clave del último filtro que disparó carga (ver $effect de carga).
	let filterKey = $state('');

	// Propósito: toggle de propiedad desde el menú (elegir la activa vuelve a Todas).
	const elegirProp = (slug: string | null): void => {
		if (slug === null || fq.prop === slug) irFeed({ prop: undefined });
		else irFeed({ prop: slug });
	};

	$effect(() => {
		// Propósito: recarga solo cuando cambian los filtros/orden reales;
		// ?post= (expandir/colapsar inline, POST-10) no recarga la lista
		// ni toca el scroll (antes recargaba por identidad nueva del objeto).
		const key = `${fq.prop}|${fq.q}|${fq.orden}|${fq.origen}`;
		if (key === filterKey) return;
		filterKey = key;
		void cargarFeed(true);
	});

	// Propósito: cambia filtros/orden preservando el resto de la URL.
	const irFeed = (parche: Record<string, string | undefined>) => {
		void goto(buildFeedQuery(page.url.searchParams, parche));
	}

	const limpiarFiltros = () => {
		irFeed({ prop: undefined, q: undefined });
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
				...(fq.prop ? { prop: fq.prop } : {}),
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
				const guardado = consumeScroll(sessionStorage);
				if (guardado !== null) {
					// Espera al render: si no, el scroll se recorta a 0.
					await tick();
					requestAnimationFrame(() => window.scrollTo(0, guardado));
				} else {
					// Cambio de filtro/orden: vuelta al inicio de la lista (CA-UI-07-02).
					window.scrollTo(0, 0);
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
				...(fq.prop ? { prop: fq.prop } : {}),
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
			saveScroll(sessionStorage, window.scrollY);
			await goto('/login?redirect=/feed');
			return;
		}
		formAbierto = true;
	}

	// Propósito: ?post= expande ese post inline en su tarjeta (POST-10);
	// sin ?post= no hay expansión. El scroll se conserva: expandir y
	// colapsar no navegan ni recargan la lista; al colapsar se vuelve
	// al punto previo a expandir.
	let postExpandido = $derived(page.url.searchParams.get('post'));
	let yPrevio = $state<number | null>(null);

	// Propósito: expande inline en el lugar (POST-10): setea ?post= sin
	// perder el scroll ni recargar el feed.
	const expandir = (id: string) => {
		if (postExpandido == null) yPrevio = window.scrollY;
		void goto(buildFeedQuery(page.url.searchParams, { post: id }), { replaceState: false, noScroll: true });
	}

	// Propósito: colapsa volviendo a quitar ?post= y restaura el punto
	// previo a expandir (o conserva el actual si se entró por enlace).
	const colapsar = () => {
		const y = yPrevio;
		yPrevio = null;
		void goto(buildFeedQuery(page.url.searchParams, { post: undefined }), { replaceState: false, noScroll: true }).then(() => {
			if (y !== null) requestAnimationFrame(() => window.scrollTo(0, y));
		});
	}

	// Propósito: con ?post= al cargar o al expandir, la tarjeta expandida
	// queda anclada con scroll-margin (CSS) sin mover el scroll del
	// usuario: el scrollIntoView automático se eliminó (UI-56: saltaba
	// la página al montar el detalle diferido). Expandir/colapsar no
	// tocan window.scrollY salvo la restauración de colapsar.

	const irDetalle = (id: string) => {
		expandir(id);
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

	// Propósito: ?publicar=1 abre el modal también al navegar sin recargar
	// (el botón Publicar del header hace goto a la misma ruta; onMount no repite).
	$effect(() => {
		if (page.url.searchParams.get('publicar') === '1' && session.getAutenticado()) formAbierto = true;
	});

	onMount(() => {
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
		<div class="flex items-stretch gap-1">
			<div class="relative flex items-center">
				<Menu
					buttonLabel="Filtros del feed"
					icon="SlidersHorizontal"
					items={[
						{ label: 'Propiedad: Todas', icon: !fq.prop ? 'Check' as const : undefined, action: () => elegirProp(null) },
						{ label: 'Propiedad: Mercado', icon: fq.prop === 'mercado' ? 'Check' as const : undefined, action: () => elegirProp('mercado') },
						{ label: 'Propiedad: Ayuda', icon: fq.prop === 'ayuda' ? 'Check' as const : undefined, action: () => elegirProp('ayuda') },
						{ label: 'Propiedad: Aviso', icon: fq.prop === 'aviso' ? 'Check' as const : undefined, action: () => elegirProp('aviso') },
						{ label: 'Propiedad: Diálogo', icon: fq.prop === 'dialogo' ? 'Check' as const : undefined, action: () => elegirProp('dialogo') },
						{ label: 'Orden: Más nuevas', icon: fq.orden === 'nuevas' ? 'Check' as const : undefined, action: () => irFeed({ orden: 'nuevas' }) },
						{ label: 'Orden: Vencen pronto', icon: fq.orden === 'vencen-pronto' ? 'Check' as const : undefined, action: () => irFeed({ orden: 'vencen-pronto' }) }
					]}
				/>
				{#if fq.orden !== 'nuevas'}
					<span aria-hidden="true" class="absolute top-1 right-1 h-1.5 w-1.5 bg-brand"></span>
				{/if}
			</div>
		</div>
		<div class="mt-2 flex min-h-[24px] flex-wrap items-center justify-between gap-3">
			<div class="text-caption text-ink-600" aria-live="polite">
				{#if fq.q}Buscando «{fq.q}».{/if}
			</div>
		</div>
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
							? 'Seguí cuentas para ver sus postas acá.'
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
						{/if}
						{#if esTienda}
							<div class="tienda-grid">
								{#each feed as p (p.id)}
									<div data-post-id={p.id}>
										{#if postExpandido === p.id}
											<PostExpandido postId={p.id} onClose={colapsar} onChange={() => cargarFeed(true)} />
										{:else}
											<TiendaCard post={p} />
										{/if}
									</div>
								{/each}
							</div>
						{:else}
						{#if postExpandido && !feed.some((p) => p.id === postExpandido)}
							<div class="mb-4" data-post-id={postExpandido}>
								<PostExpandido postId={postExpandido} onClose={colapsar} onChange={() => cargarFeed(true)} />
							</div>
						{/if}
						<div class="tablon">
							{#each feed as p, i (p.id)}
								<article class="tablon-item" data-post-id={p.id}>
									<button type="button" class="sr-only whitespace-normal break-all" onclick={() => irDetalle(p.id)}>Abrir el post «{p.titulo}»</button>
									{#if postExpandido === p.id}
										<div class="detalle-reserva">
											<PostExpandido postId={p.id} onClose={colapsar} onChange={() => cargarFeed(true)} />
										</div>
									{:else}
										<FeedCard post={p} onresolver={() => cargarFeed(true)} onguardar={() => trasGuardar(p.id)} />
									{/if}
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
						<!-- Leyenda discreta de la iconografía de propiedades (UI-52):
						     el menú de filtros solo marca con Check, así que esta
						     línea enseña qué significa cada icono. -->
						<p class="leyenda-prop">
							{#each LEYENDA_PROPS as p (p)}
								<span class="leyenda-item" title={propertyLabel(p)}><Icon name={iconForProperty(p)} etiqueta={propertyLabel(p)} /> {propertyLabel(p).charAt(0) + propertyLabel(p).slice(1).toLowerCase()}</span>
							{/each}
						</p>
					{/snippet}
				</EstadoVista>
			{/if}
		</main>

		<!-- CD: riel de 20rem solo con pantalla ≥1280px (DIS-32) -->
		<aside aria-label="Sugerencias" class="hidden w-80 shrink-0 xl:block">
			<section aria-labelledby="t-cajas" class="border border-ink-300 bg-paper-raised p-4">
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
		column-gap: 24px;
		padding: 24px;
	}
	@media (max-width: 1023px) {
		.tablon { columns: 1; }
	}
	.tablon-item {
		break-inside: avoid;
		margin-bottom: 24px;
		/* UI-56: ancla estable al expandir sin scrollIntoView (no salta). */
		scroll-margin-top: 16px;
		/* Estres 320: el item no impone min-content a la columna;
		   la tarjeta rompe adentro en vez de ensanchar la página. */
		min-width: 0;
		max-width: 100%;
		overflow: hidden;
	}
	.detalle-reserva {
		/* UI-56: reserva de altura mientras carga el detalle diferido:
		   evita el colapso a 0 y el salto al pintar el contenido final. */
		min-height: 320px;
		content-visibility: auto;
		contain-intrinsic-size: auto 480px;
	}
	.tienda-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
		padding: 16px;
	}
 	.sugerencias-movil { display: none; }
	/* Leyenda discreta de iconos de propiedad (UI-52): una sola línea. */
	.leyenda-prop {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.4rem 1rem;
		margin: 1rem 0 0;
		font-size: var(--font-caption);
		color: var(--color-ink-600);
	}
	.leyenda-item {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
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
