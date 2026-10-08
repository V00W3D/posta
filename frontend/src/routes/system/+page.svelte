<!--
TYPE: Functional
ROLE: Página /system: una sola consola donde el proyecto se ve, se lee y se prueba.
RESPONSIBILITY: Chips por flujo y Consola viva con diagrama, código, laboratorio y tribunal.
-->
<script lang="ts">
	/**
	 * @component SystemPage
	 * @description Un flujo a la vez, entero: diagrama, código con marcas, sondas reales y Q&A.
	 */
	import { onMount } from 'svelte';
	import { FLOWS } from '$lib/features/system/data';
	import { fetchMap, type LiveEndpoint } from '$lib/features/system/api-viva';
	import ConsoleView from '$lib/features/system/ConsoleView.svelte';

	let active = $state(FLOWS[0]!.id);
	// Endpoints vivos por tag: el mapa de la API orientado al flujo.
	let byTag = $state<Record<string, LiveEndpoint[]>>({});
	let mapFail = $state(false);
	const flow = $derived(FLOWS.find((f) => f.id === active) ?? FLOWS[0]!);
	const endpoints = $derived(byTag[flow.tag] ?? []);
	const totalEndpoints = $derived(Object.values(byTag).reduce((s, l) => s + l.length, 0));

	onMount(async () => {
		try {
			const m = await fetchMap();
			byTag = m.byTag;
		} catch {
			mapFail = true;
		}
	});
</script>

<svelte:head>
	<title>Sistema — Posta</title>
</svelte:head>

<main class="mx-auto max-w-5xl px-6 py-8">
	<p class="text-caption uppercase tracking-widest text-ink-400">Prototipo · solo dev local</p>
	<h1 class="font-display text-display mt-1 font-bold text-ink-900">Posta por dentro</h1>
	<p class="mt-2 max-w-2xl text-body-lg text-ink-600">
		Un flujo a la vez, entero: diagrama, código, prueba real y defensa. {totalEndpoints} endpoints vivos.
	</p>
	{#if mapFail}
		<p class="mt-3 rounded-none bg-amber-50 px-4 py-2 text-body text-amber-800">Sin backend dev: el mapa vivo necesita :8081 corriendo.</p>
	{/if}

	<div class="mt-6 flex flex-wrap gap-2">
		{#each FLOWS as f}
			<button
				class="rounded-none px-4 py-1.5 text-body {f.id === active ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
				onclick={() => (active = f.id)}
			>
				{f.name}
			</button>
		{/each}
	</div>

	{#key flow.id}
		<ConsoleView {flow} {endpoints} />
	{/key}
</main>
