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
	import NavFlotante from '$lib/features/world/NavFlotante.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { Bookmark } from '@lucide/svelte';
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
		} catch (e) {
			errorLista = e instanceof Error ? e.message : 'No se pudieron cargar los guardados';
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
	<NavFlotante vista="guardados" />

	<main class="relative z-10 flex min-h-0 flex-1 flex-col items-center overflow-y-auto pt-4 pr-3 pb-4 pl-64">
		<div class="w-[95%] rounded-none border-2 border-ink-700 bg-paper p-4 sm:w-[80%] sm:max-w-5xl">
			<h1 class="px-1 font-display text-lg font-bold text-ink-900">Guardados</h1>
			{#if !session.autenticado && !cargando}
				<div class="rounded-none border border-ink-300 bg-paper-raised p-8 text-center">
					<Bookmark size={28} aria-hidden="true" class="mx-auto mb-2 text-brand" />
					<p class="font-display text-lg font-bold text-ink-900">Iniciá sesión para ver tus guardadas</p>
					<div class="mt-4 flex justify-center">
						<Button variant="brand" onclick={() => goto('/login')}>Iniciar sesión</Button>
					</div>
				</div>
			{:else if cargando}
				<div class="mt-3 flex flex-col gap-3" aria-busy="true">
					<Skeleton variant="rect" height="120px" />
					<Skeleton variant="rect" height="120px" />
				</div>
			{:else if errorLista}
				<div class="mt-3 rounded-none border border-ink-300 bg-paper-raised py-10 text-center">
					<p class="mb-3 text-body text-danger">{errorLista}</p>
					<Button variant="secondary" onclick={() => cargar(true)}>Reintentar</Button>
				</div>
			{:else if lista.length === 0}
				<div class="mt-3 rounded-none border border-dashed border-ink-300 bg-paper-raised p-8 text-center">
					<Bookmark size={28} aria-hidden="true" class="mx-auto mb-2 text-brand" />
					<p class="font-display text-lg font-bold text-ink-900">Todavía no guardaste nada</p>
					<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
						Tocá Guardar en una posta y la vas a ver acá.
					</p>
					<div class="mt-4 flex justify-center">
						<Button variant="secondary" onclick={() => goto('/feed')}>Ir al feed</Button>
					</div>
				</div>
			{:else}
				<div class="mt-3 flex flex-col divide-y divide-ink-200">
					{#each lista as p (p.id)}
						<div class="py-3 first:pt-0 last:pb-0">
							<FeedCard posta={p} onresolver={() => cargar(true)} onguardar={() => trasGuardar(p.id)} />
						</div>
					{/each}
				</div>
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
	</main>
</div>
