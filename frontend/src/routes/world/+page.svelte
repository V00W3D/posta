<script lang="ts">
	/**
	 * @component Page
	 * @description World: ciudad explorable a pantalla completa, solo
	 *              lectura. Click en un terreno abre su card y de ahí se
	 *              visita /user/:username. El feed clásico vive en /feed.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi, type Parcela } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import CiudadFondo from '$lib/features/world/CiudadFondo.svelte';
	import CardVecino from '$lib/features/world/CardVecino.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';

	const ciudad = createResource(worldApi.plots);

	let filtroAutor: string | null = $state(null);
	let datosTerreno: Array<{ clave: string; valor: string }> = $state([]);
	let cardAbierta = $state(false);

	// Propósito: al elegir terreno se abre la card del vecino; visitar
	// lleva a su casa (/user/:username). Solo lectura pública.
	async function elegirTerreno(username: string) {
		filtroAutor = username;
		cardAbierta = true;
		datosTerreno = [];
		try {
			datosTerreno = await worldApi.atributosDe(username);
		} catch {
			datosTerreno = [];
		}
	}

	function cerrarCard() {
		cardAbierta = false;
		filtroAutor = null;
		datosTerreno = [];
	}

	let vecino = $derived((ciudad.data ?? []).find((p) => p.username === filtroAutor) ?? null);

	onMount(() => {
		ciudad.load();
		const alTecla = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && cardAbierta) cerrarCard();
		};
		window.addEventListener('keydown', alTecla);
		return () => window.removeEventListener('keydown', alTecla);
	});
</script>

<svelte:head><title>World — Posta</title></svelte:head>

<div class="relative flex h-dvh flex-col overflow-hidden">
	<div class="absolute inset-0">
		<CiudadFondo
			parcelas={(ciudad.data ?? []) as Parcela[]}
			explorable
			seleccion={filtroAutor}
			onterreno={elegirTerreno}
			onvisitar={(u) => goto(`/user/${u}`)}
		/>
		{#if cardAbierta && vecino}
			<!-- Click afuera cierra la card; la card frena la propagación -->
			<div
				class="absolute inset-0 z-10"
				role="presentation"
				onclick={cerrarCard}
			>
				<div role="presentation" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
					<CardVecino
						parcela={vecino}
						atributos={datosTerreno}
						oncerrar={cerrarCard}
					/>
				</div>
			</div>
		{/if}
	</div>

	<header class="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2">
		<h1 class="font-display text-2xl font-black text-ink-900">World</h1>
		<div class="flex items-center gap-3">
			{#if session.autenticado}
				<span class="text-caption text-ink-700">Hola, <strong>{session.username}</strong></span>
			{:else}
				<a href="/login" class="text-caption font-bold underline hover:text-brand">Entrar</a>
			{/if}
			<a href="/feed" class="text-caption font-bold underline hover:text-brand">Feed</a>
		</div>
	</header>

	{#if ciudad.loading}
		<div class="relative z-10 mx-3 flex flex-col gap-3" aria-busy="true">
			<Skeleton variant="rect" height="120px" />
		</div>
	{:else if ciudad.error}
		<div class="relative z-10 mx-auto mt-10 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="mb-3 text-body text-danger">{ciudad.error?.message}</p>
			<Button variant="secondary" onclick={() => ciudad.reload()}>Reintentar</Button>
		</div>
	{:else}
		<p class="pointer-events-none relative z-10 mx-auto mt-2 rounded-md bg-paper/90 px-3 py-2 text-body text-ink-700">
			Tocá un terreno para conocer a tu vecino y visitar su casa.
		</p>
	{/if}
</div>
