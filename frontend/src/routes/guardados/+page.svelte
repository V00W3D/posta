<script lang="ts">
	/**
	 * @component Page
	 * @description Mis postas guardadas: reutiliza FeedCard; sin sesión
	 *              pide iniciar sesión.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';
	import { VACIOS, ERRORES } from '$lib/voz/mensajes';
	import type { Posta } from '$lib/domain/posta';

	const LIMITE = 20;

	let lista: Posta[] = $state([]);
	let cargando = $state(true);
	let trayendoMas = $state(false);
	let hayMas = $state(true);
	let errorLista: string | null = $state(null);
	let centinela: HTMLDivElement | null = $state(null);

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

	// Propósito: al desguardar desde acá la card sale de la lista local.
	function trasGuardar(id: string) {
		lista = lista.filter((p) => p.id !== id);
	}

	let observador: IntersectionObserver | null = null;

	onMount(() => {
		if (!session.autenticado) {
			cargando = false;
			return;
		}
		void cargar(true);
		observador = new IntersectionObserver(
			(entradas) => {
				if (entradas[0]?.isIntersecting && hayMas && !cargando && !trayendoMas && !errorLista) {
					void cargar(false);
				}
			},
			{ rootMargin: '320px' }
		);
		if (centinela) observador.observe(centinela);
		return () => observador?.disconnect();
	});

	$effect(() => {
		if (centinela && observador) observador.observe(centinela);
	});
</script>

<svelte:head><title>Guardados — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden bg-ink-200">

	<div class="flex min-h-0 flex-1 flex-col items-center pt-4 pb-4">
		<div class="w-[95%] rounded-none border-2 border-ink-700 bg-paper p-4 sm:w-[80%] sm:max-w-5xl">
			<h1 class="px-1 font-display text-lg font-bold text-ink-900">Guardados</h1>
			{#if !session.autenticado && !cargando}
				<EstadoVista
				cargando={false}
				error={null}
				vacio={true}
				tituloVacio={VACIOS.guardados.titulo}
				textoVacio={VACIOS.guardados.texto}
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
				vacio={lista.length === 0}
				tituloVacio={VACIOS.guardados.titulo}
				textoVacio={VACIOS.guardados.texto}
				ilustracion="marcador"
				etiquetaAccionVacio="Ir al feed"
				onreintentar={() => cargar(true)}
				onaccionVacio={() => goto('/feed')}
			>
				<div class="mt-3 flex flex-col divide-y divide-ink-200">
					{#each lista as p, i (p.id)}
						<div class="dis07-tarjeta py-3 first:pt-0 last:pb-0" style="--dis07-i: {Math.min(i, 5)}">
							<FeedCard posta={p} onresolver={() => cargar(true)} onguardar={() => trasGuardar(p.id)} />
						</div>
					{/each}
				</div>
			</EstadoVista>
				{#if hayMas}
					<div bind:this={centinela} class="pt-2 text-center">
						<button
							type="button"
							class="min-h-[44px] cursor-pointer px-4 py-3 text-body font-semibold text-ink-600 underline underline-offset-4 hover:text-brand"
							onclick={() => cargar(false)}
							disabled={trayendoMas}
						>
							{trayendoMas ? 'Trayendo…' : 'Ver más'}
						</button>
					</div>
				{/if}
			{/if}
		</div>
	</div>
</div>
