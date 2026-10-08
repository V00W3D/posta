<!--
TYPE: Functional
ROLE: Página /system: monta la consola de tesis a viewport completo, sin scroll de página.
RESPONSIBILITY: Chips por flujo y ThesisConsole viva con diagrama, componente real, código y sondas.
-->
<script lang="ts">
	/**
	 * @component SystemPage
	 * @description Cromado mínimo: título, chips de flujo y la consola ocupando el resto.
	 */
	import { onMount } from 'svelte';
	import { FLOWS } from '$lib/features/system/data';
	import { fetchMap, type LiveEndpoint } from '$lib/features/system/api-viva';
	import ThesisConsole from '$lib/features/system/ThesisConsole.svelte';

	let active = $state(FLOWS[0]!.id);
	// Endpoints vivos por tag: el mapa de la API orientado al flujo.
	let byTag = $state<Record<string, LiveEndpoint[]>>({});
	const flow = $derived(FLOWS.find((f) => f.id === active) ?? FLOWS[0]!);
	const endpoints = $derived(byTag[flow.tag] ?? []);

	onMount(async () => {
		try {
			byTag = (await fetchMap()).byTag;
		} catch {
			byTag = {};
		}
	});
</script>

<svelte:head>
	<title>Sistema — Posta</title>
</svelte:head>

<main class="mx-auto flex h-[var(--h-view)] max-w-6xl flex-col overflow-hidden px-6 py-4">
	<div class="flex flex-wrap items-baseline gap-x-4">
		<h1 class="font-display text-title font-bold text-ink-900">Posta por dentro</h1>
		<div class="flex flex-wrap gap-2">
			{#each FLOWS as f}
				<button
					class="rounded-none px-4 py-1.5 text-body {f.id === active ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
					onclick={() => (active = f.id)}
				>
					{f.name}
				</button>
			{/each}
		</div>
	</div>

	<div class="mt-2 min-h-0 flex-1">
		{#key flow.id}
			<ThesisConsole {flow} {endpoints} />
		{/key}
	</div>
</main>
