
<script lang="ts">
	/**
	 * @component Page
	 * @description Mis guardadas (UI-14): contador, chips por categoría,
	 *              orden, rejilla de 2 columnas con Quitar visible y columna
	 *              "Vencen pronto". Quitar ofrece Deshacer durante 5 s.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { ERRORES } from '$lib/voz/mensajes';
	import type { Posta } from '$lib/domain/posta';
	import { filtrarGuardados, ordenarGuardados, vencenPronto, type OrdenGuardados } from './guardados';

	const LIMITE = 20;
	const DESHACER_MS = 5000;

	interface Quitada {
		posta: Posta;
		indice: number;
		timer: ReturnType<typeof setTimeout>;
	}

	let lista: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorLista: string | null = $state(null);
	let categoria = $state('todas');
	let orden: OrdenGuardados = $state('recientes');
	let quitadas: Quitada[] = $state([]);
	let centinela: HTMLDivElement | null = $state(null);
	let sesionLista = $state(false);

	// Propósito: esperar a session.iniciar() del layout antes de decidir
	// entre "anónimo" y cargar; si no, un refresh con sesión válida
	// parpadea a "iniciar sesión" y nunca trae los guardados.
	$effect(() => {
		if (!session.cargando && !sesionLista) {
			sesionLista = true;
			if (session.autenticado) void cargar(true);
			else cargando = false;
		}
	});

	// Propósito: vista filtrada+ordenada de lo ya traído; el filtro y el
	// orden son de cliente (un guardado es un conjunto chico y personal).
	let visibles = $derived(ordenarGuardados(filtrarGuardados(lista, categoria), orden));
	let pronto = $derived(vencenPronto(lista));
	let catsPresentes = $derived([...new Set(lista.map((p) => p.categoria))]);

	// Propósito: lote paginado de /cuenta/guardados; hay más mientras el
	// lote venga lleno (igual que el feed, sin total en el body).
	async function cargar(desdeCero = false) {
		const offset = desdeCero ? 0 : lista.length;
		if (desdeCero) {
			cargando = true;
			errorLista = null;
		} else trayendoMas = true;
		try {
			const lote = await worldApi.guardados(LIMITE, offset);
			lista = desdeCero ? lote : [...lista, ...lote];
			hayMas = lote.length === LIMITE;
		} catch {
			errorLista = ERRORES.carga;
		} finally {
			cargando = false;
			trayendoMas = false;
		}
	}

	// Propósito: la quitada sale de la lista pero se puede deshacer 5 s;
	// pasado ese plazo queda invisible (borrada de la vista).
	function registrarQuitada(p: Posta) {
		const indice = lista.findIndex((x) => x.id === p.id);
		if (indice < 0) return;
		lista = lista.filter((x) => x.id !== p.id);
		const timer = setTimeout(() => {
			quitadas = quitadas.filter((q) => q.posta.id !== p.id);
		}, DESHACER_MS);
		quitadas = [...quitadas.filter((q) => q.posta.id !== p.id), { posta: p, indice, timer }];
	}

	// Propósito: Quitar visible de cada papelito; desguarda en el servidor
	// y registra la ventana de Deshacer.
	async function quitar(p: Posta) {
		try {
			await postasApi.desguardar(p.id);
			registrarQuitada({ ...p, guardada: false });
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo quitar');
		}
	}

	// Propósito: la card también puede desguardar desde su menú; el toggle
	// ya pasó en el servidor, así que solo se registra la ventana local.
	function trasGuardar(p: Posta) {
		if (!p.guardada) registrarQuitada(p);
	}

	// Propósito: Deshacer vuelve a guardar en el servidor y repone la
	// card en su posición original de la lista.
	async function deshacer(id: string) {
		const q = quitadas.find((x) => x.posta.id === id);
		if (!q) return;
		clearTimeout(q.timer);
		quitadas = quitadas.filter((x) => x.posta.id !== id);
		try {
			await postasApi.guardar(id);
			const repuesta = { ...q.posta, guardada: true };
			const copia = [...lista];
			copia.splice(Math.min(q.indice, copia.length), 0, repuesta);
			lista = copia;
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo deshacer');
		}
	}

	let observador: IntersectionObserver | null = null;

	onMount(() => {
		void categorias.load();
		observador = new IntersectionObserver(
			(entradas) => {
				if (entradas[0]?.isIntersecting && hayMas && !cargando && !trayendoMas && !errorLista) {
					void cargar(false);
				}
			},
			{ rootMargin: '320px' }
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
						GUARDADOS{#if session.autenticado && !cargando} ({lista.length}{hayMas ? '+' : ''}){/if}
					</h1>
					<div class="mx-auto flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Filtrar por categoría">
						<button
							type="button"
							class="min-h-[44px] rounded-full border-2 px-3 py-1 text-body font-semibold {categoria === 'todas' ? 'border-ink-900 bg-ink-900 text-paper' : 'border-ink-300 bg-paper text-ink-700'}"
							aria-pressed={categoria === 'todas'}
							onclick={() => (categoria = 'todas')}
						>
							Todas
						</button>
						{#each catsPresentes as cat (cat)}
							<button
								type="button"
								class="min-h-[44px] rounded-full border-2 px-3 py-1 text-body font-semibold {categoria === cat ? 'border-ink-900 bg-ink-900 text-paper' : 'border-ink-300 bg-paper text-ink-700'}"
								aria-pressed={categoria === cat}
								onclick={() => (categoria = categoria === cat ? 'todas' : cat)}
							>
								{categorias.etiquetaDe(cat)}
							</button>
						{/each}
					</div>
					<label class="ml-auto inline-flex min-h-[44px] items-center gap-2 text-body font-semibold text-ink-700">
						Orden
						<select
							bind:value={orden}
							class="min-h-[44px] rounded-none border-2 border-ink-300 bg-paper px-2 py-1 text-body text-ink-900"
						>
							<option value="recientes">Guardadas recientemente</option>
							<option value="vencen-pronto">Vencen pronto</option>
						</select>
					</label>
				</div>
			</div>

			{#if !session.autenticado && !cargando}
				<EstadoVista
					cargando={false}
					error={null}
					vacio={true}
					tituloVacio="Todavía no guardaste nada"
					textoVacio="Guardá papelitos para encontrarlos después."
					ilustracion="marcador"
					etiquetaAccionVacio="Iniciar sesión"
					onaccionVacio={() => goto('/login')}
				>
					<div></div>
				</EstadoVista>
			{:else}
				<EstadoVista
					cargando={cargando}
					error={errorLista ?? null}
					vacio={visibles.length === 0}
					tituloVacio="Todavía no guardaste nada"
					textoVacio="Guardá papelitos para encontrarlos después."
					ilustracion="marcador"
					etiquetaAccionVacio="Ir al feed"
					onreintentar={() => cargar(true)}
					onaccionVacio={() => goto('/feed')}
				>
					<div class="flex flex-col gap-4 lg:flex-row lg:items-start">
						<!-- CC: rejilla de papelitos, 2 columnas -->
						<div class="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
							{#each visibles as p (p.id)}
								{#if p.disponible === false}
									<div class="rounded-none border-2 border-ink-300 bg-ink-100 p-4" aria-label="Papelito no disponible">
										<p class="text-body font-semibold text-ink-500">Este papelito ya no está</p>
										<Button variant="ghost" onclick={() => void quitar(p)}>
											<Icono nombre="BookmarkX" /> Quitar
										</Button>
									</div>
								{:else}
									<div class="dis07-tarjeta">
										<FeedCard posta={{ ...p, guardada: true }} onresolver={() => cargar(true)} onguardar={() => trasGuardar(p)} />
										<Button variant="ghost" onclick={() => void quitar(p)} aria-label="Quitar «{p.titulo}» de guardados">
											<Icono nombre="BookmarkX" /> Quitar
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
											<a href="/postas/{p.id}" class="block min-h-[44px] rounded-none border border-ink-200 px-3 py-2 text-body font-semibold text-ink-800 hover:text-brand">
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
				{#if lista.length > 0}
					<div bind:this={centinela} class="pb-2 text-center text-body text-ink-600">
						{#if hayMas}
							<button
								type="button"
								class="min-h-[44px] cursor-pointer px-4 py-3 font-semibold text-ink-600 underline underline-offset-4 hover:text-brand"
								onclick={() => cargar(false)}
								disabled={trayendoMas}
							>
								{trayendoMas ? 'Trayendo…' : 'Ver más'}
							</button>
						{:else}
							<p>Ya viste todo</p>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</div>

	<!-- Aviso de quitada con Deshacer (5 s) -->
	{#if quitadas.length > 0}
		<div class="pointer-events-none fixed inset-x-0 bottom-4 z-toast flex flex-col items-center gap-2" role="status" aria-live="polite">
			{#each quitadas as q (q.posta.id)}
				<div class="pointer-events-auto flex min-h-[44px] items-center gap-3 rounded-none border-2 border-ink-900 bg-ink-900 px-4 py-2 text-body text-paper">
					<span>Quitada «{q.posta.titulo}»</span>
					<button
						type="button"
						class="min-h-[44px] cursor-pointer px-2 font-bold underline underline-offset-4"
						onclick={() => void deshacer(q.posta.id)}
					>
						Deshacer
					</button>
				</div>
			{/each}
		</div>
	{/if}
</div>
