
<script lang="ts">
	/**
	 * @component Page
	 * @description Mis guardadas (UI-22): contador, chips por categoría,
	 * orden, rejilla de 2 columnas con Quitar visible y columna
	 * "Vencen pronto". Quitar ofrece Deshacer durante 5 s.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { postsApi } from '$lib/features/posts/api';
	import { session } from '$lib/stores/session.svelte';
	import { categorias } from '$lib/stores/categories.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { ERRORES, caida } from '$lib/voz/messages';
	import type { Post } from '$lib/domain/post';
	import { filtrarGuardados, ordenarGuardados, vencenPronto, quitarDeLista, reponerEnIndice, esGris, DESHACER_MS, type OrdenGuardados } from './guardados';

	const LIMITE = 20;

	type Quitada = {
		post: Post;
		indice: number;
		timer: ReturnType<typeof setTimeout>;
	};

	let list: Post[] = $state([]);
	let loading = $state(true);
	let fetchingMore = $state(false);
	let hayMas = $state(true);
	let listError: string | null = $state(null);
	let category = $state('todas');
	let sort: OrdenGuardados = $state('recientes');
	let quitadas: Quitada[] = $state([]);
	let centinela: HTMLDivElement | null = $state(null);
	let sessionReady = $state(false);
	// Tope DIS-14: páginas cargadas solas desde la última pausa.
	let autos = $state(0);
	let pausado = $derived(hayMas && autos >= 3);

	// Propósito: esperar a session.iniciar() del layout antes de decidir
	// entre "anónimo" y cargar; si no, un refresh con sesión válida
	// parpadea a "iniciar sesión" y nunca trae los guardados.
	$effect(() => {
		if (!session.getCargando() && !sessionReady) {
			sessionReady = true;
			if (session.getAutenticado()) void cargar(true);
			else loading = false;
		}
	});

	// Propósito: vista filtrada+ordenada de lo ya traído; el filtro y el
	// orden son de cliente (un guardado es un conjunto chico y personal).
	let visibles = $derived(ordenarGuardados(filtrarGuardados(list, category), sort));
	let pronto = $derived(vencenPronto(list));
	let catsPresentes = $derived([...new Set(list.map((p) => p.categoria))]);

	// Propósito: lote paginado de /cuenta/guardados; hay más mientras el
	// lote venga lleno (igual que el feed, sin total en el body).
	const cargar = async (desdeCero = false) => {
		const offset = desdeCero ? 0 : list.length;
		if (desdeCero) {
			loading = true;
			listError = null;
			autos = 0;
		} else fetchingMore = true;
		try {
			const lote = await worldApi.guardados(LIMITE, offset);
			list = desdeCero ? lote : [...list, ...lote];
			hayMas = lote.length === LIMITE;
		} catch {
			listError = ERRORES.carga;
		} finally {
			loading = false;
			fetchingMore = false;
		}
	}

	// Propósito: la quitada sale de la lista pero se puede deshacer 5 s;
	// pasado ese plazo queda invisible (borrada de la vista).
	const registrarQuitada = (p: Post) => {
		const { resto, indice } = quitarDeLista(list, p.id);
		if (indice < 0) return;
		list = resto;
		const timer = setTimeout(() => {
			quitadas = quitadas.filter((q) => q.post.id !== p.id);
		}, DESHACER_MS);
		quitadas = [...quitadas.filter((q) => q.post.id !== p.id), { post: p, indice, timer }];
	}

	// Propósito: Quitar visible de cada posta; desguarda en el servidor
	// y registra la ventana de Deshacer.
	const quitar = async (p: Post) => {
		try {
			await postsApi.desguardar(p.id);
			registrarQuitada({ ...p, guardada: false });
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('quitar'));
		}
	}

	// Propósito: la card también puede desguardar desde su menú; el toggle
	// ya pasó en el servidor, así que solo se registra la ventana local.
	const trasGuardar = (p: Post) => {
		if (!p.guardada) registrarQuitada(p);
	}

	// Propósito: Deshacer vuelve a guardar en el servidor y repone la
	// card en su posición original de la lista.
	const deshacer = async (id: string) => {
		const q = quitadas.find((x) => x.post.id === id);
		if (!q) return;
		clearTimeout(q.timer);
		quitadas = quitadas.filter((x) => x.post.id !== id);
		try {
			await postsApi.guardar(id);
			const repuesta = { ...q.post, guardada: true };
			list = reponerEnIndice(list, repuesta, q.indice);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('deshacer'));
		}
	}

	let observador: IntersectionObserver | null = null;

	onMount(() => {
		void categorias.load();
		observador = new IntersectionObserver(
			(entradas) => {
				if (entradas[0]?.isIntersecting && hayMas && !pausado && !loading && !fetchingMore && !listError) {
					autos += 1;
					void cargar(false);
				}
			},
			{ rootMargin: '600px' }
		);
		if (centinela) observador.observe(centinela);
		return () => {
			observador?.disconnect();
			for (const q of quitadas) clearTimeout(q.timer);
		};
	});

	$effect(() => {
		if (centinela && observador) observador.observe(centinela);
	});
</script>

<svelte:head><title>Guardados — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden bg-ink-200">
	<div class="min-h-0 flex-1 overflow-y-auto">
		<div class="mx-auto flex w-[95%] max-w-6xl flex-col gap-4 py-4">
			<!-- AI · AC · AD: título+contador, chips de categoría, orden -->
			<div data-cabecera-contenido class="rounded-none border-2 border-ink-700 bg-paper p-4">
				<div class="flex flex-wrap items-center gap-3">
					<h1 class="font-display text-lg font-bold text-ink-900">
						GUARDADOS{#if session.getAutenticado() && !loading} ({list.length}{hayMas ? '+' : ''}){/if}
					</h1>
					{#if list.length > 0}
					<div class="mx-auto flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Filtrar por categoría">
						<button
							type="button"
							class="min-h-[44px]  border-2 px-3 py-1 text-body font-semibold {category === 'todas' ? 'border-ink-900 bg-ink-900 text-paper' : 'border-ink-300 bg-paper text-ink-700'}"
							aria-pressed={category === 'todas'}
							onclick={() => (category = 'todas')}
						>
							Todas
						</button>
						{#each catsPresentes as cat (cat)}
							<button
								type="button"
								class="min-h-[44px]  border-2 px-3 py-1 text-body font-semibold {category === cat ? 'border-ink-900 bg-ink-900 text-paper' : 'border-ink-300 bg-paper text-ink-700'}"
								aria-pressed={category === cat}
								onclick={() => (category = category === cat ? 'todas' : cat)}
							>
								{categorias.etiquetaDe(cat)}
							</button>
						{/each}
					</div>
					{/if}
					{#if list.length > 0}
					<label class="ml-auto inline-flex min-h-[44px] items-center gap-2 text-body font-semibold text-ink-700">
						Orden
						<select
							bind:value={sort}
							class="min-h-[44px] rounded-none border-2 border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
						>
							<option value="recientes">Guardadas recientemente</option>
							<option value="vencen-pronto">Vencen pronto</option>
						</select>
					</label>
					{/if}
				</div>
			</div>

			{#if !session.getAutenticado() && !loading}
				<EstadoVista
					cargando={false}
					error={null}
					vacio={true}
					titleVacio="Todavía no guardaste nada"
					textVacio="Guardá postas para encontrarlas después."
					ilustracion="marcador"
					etiquetaActionVacio="Iniciar sesión"
					onactionVacio={() => goto('/login')}
				>
					<div></div>
				</EstadoVista>
			{:else}
				<EstadoVista
					cargando={loading}
					error={listError ?? null}
					vacio={visibles.length === 0}
					titleVacio="Todavía no guardaste nada"
					textVacio="Guardá postas para encontrarlas después."
					ilustracion="marcador"
					etiquetaActionVacio="Ir al feed"
					onreintentar={() => cargar(true)}
					onactionVacio={() => goto('/feed')}
				>
					<div class="flex flex-col gap-4 lg:flex-row lg:items-start">
						<!-- CC: rejilla de postas, 2 columnas -->
						<div class="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
							{#each visibles as p (p.id)}
								{#if esGris(p)}
									<div class="rounded-none border-2 border-ink-300 bg-ink-100 p-4" aria-label="Posta no disponible">
										<p class="text-body font-semibold text-ink-500">Esta posta ya no está</p>
										<Button variant="ghost" onclick={() => void quitar(p)}>
											<Icon name="BookmarkX" /> Quitar
										</Button>
									</div>
								{:else}
									<div class="dis07-tarjeta">
										<FeedCard post={{ ...p, guardada: true }} onresolver={() => cargar(true)} onguardar={() => trasGuardar(p)} />
										<Button variant="ghost" onclick={() => void quitar(p)} aria-label="Quitar «{p.titulo}» de guardados">
											<Icon name="BookmarkX" /> Quitar
										</Button>
									</div>
								{/if}
							{/each}
						</div>
						<!-- CD: columna de 320 px con las que vencen pronto -->
						<aside class="w-full shrink-0 rounded-none border-2 border-ink-700 bg-paper p-4 lg:w-[320px]" aria-label="Vencen pronto">
							<h2 class="font-display text-base font-bold text-ink-900">Vencen pronto</h2>
							{#if pronto.length === 0}
								<p class="mt-2 text-body text-ink-600">Ninguna guardada vence en los próximos 3 días.</p>
							{:else}
								<ul class="mt-2 flex flex-col gap-2">
									{#each pronto as p (p.id)}
										<li>
											<a href="/feed?post={p.id}" class="block min-h-[44px] rounded-none border border-ink-200 px-3 py-2 text-body font-semibold text-ink-800 hover:text-brand">
												{p.titulo}
											</a>
										</li>
									{/each}
								</ul>
							{/if}
						</aside>
					</div>
				</EstadoVista>
				<!-- BC: carga de más / fin -->
				{#if list.length > 0}
					<div bind:this={centinela} class="pb-2 text-center text-body text-ink-600">
						{#if hayMas}
							<button
								type="button"
								class="min-h-[44px] cursor-pointer px-4 py-3 font-semibold text-ink-600 underline underline-offset-4 hover:text-brand"
								onclick={() => {
									autos = 0;
									void cargar(false);
								}}
								disabled={fetchingMore}
							>
								{fetchingMore ? 'Trayendo…' : 'Ver más'}
							</button>
						{:else}
							<p>Ya viste todo por hoy</p>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</div>

	<!-- Aviso de quitada con Deshacer (5 s) -->
	{#if quitadas.length > 0}
		<div class="pointer-events-none fixed inset-x-0 bottom-4 z-toast flex flex-col items-center gap-2" role="status" aria-live="polite">
			{#each quitadas as q (q.post.id)}
				<div class="pointer-events-auto flex min-h-[44px] items-center gap-3 rounded-none border-2 border-ink-900 bg-ink-900 px-4 py-2 text-body text-paper">
					<span>Quitada «{q.post.titulo}»</span>
					<button
						type="button"
						class="min-h-[44px] cursor-pointer px-2 font-bold underline underline-offset-4"
						onclick={() => void deshacer(q.post.id)}
					>
						Deshacer
					</button>
				</div>
			{/each}
		</div>
	{/if}
</div>
