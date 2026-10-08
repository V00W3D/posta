<!--
TYPE: Functional
ROLE: Página /system/[flujo]/[paso]: un paso con URL propia, navegable.
RESPONSIBILITY: Resolver flujo y paso desde la URL, chips entre flujos, consola con aviso de paso.
-->
<script lang="ts">
	/**
	 * @component StepPage
	 * @description Cada endpoint tiene su página: /system/entrar/2 es el contrato login.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { FLOWS } from '$lib/features/system/data';
	import { fetchMap, type LiveEndpoint } from '$lib/features/system/api-viva';
	import ThesisConsole from '$lib/features/system/ThesisConsole.svelte';
	import { onMount } from 'svelte';

	const flow = $derived(FLOWS.find((f) => f.id === page.params.flow) ?? null);
	const rawStep = $derived(Number(page.params.step));
	const total = $derived(flow?.steps.length ?? 0);
	// Paso 1-based en la URL, clamp a rango válido.
	const at = $derived(!flow || !Number.isInteger(rawStep) ? 0 : Math.min(Math.max(rawStep, 1), total));

	let byTag = $state<Record<string, LiveEndpoint[]>>({});
	const endpoints = $derived(flow ? (byTag[flow.tag] ?? []) : []);

	$effect(() => {
		if (!flow) void goto('/system');
		else if (at !== rawStep) void goto(`/system/${flow.id}/${at}`, { replaceState: true });
	});

	onMount(async () => {
		try {
			byTag = (await fetchMap()).byTag;
		} catch {
			byTag = {};
		}
	});

	const goStep = (i: number): void => {
		if (flow) void goto(`/system/${flow.id}/${i + 1}`);
	};
</script>

<svelte:head>
	<title>{flow ? `${flow.name} · paso ${at}` : 'Sistema'} — Posta</title>
</svelte:head>

{#if flow}
	<main class="mx-auto flex h-[var(--h-view)] max-w-6xl flex-col overflow-hidden px-6 py-4">
		<div class="flex flex-wrap items-baseline gap-x-4">
			<h1 class="font-display text-title font-bold text-ink-900">Posta por dentro</h1>
			<nav class="flex flex-wrap gap-2" aria-label="Flujos">
				{#each FLOWS as f}
					<a
						class="rounded-none px-4 py-1.5 text-body {f.id === flow.id ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
						href={`/system/${f.id}/1`}
					>
						{f.name}
					</a>
				{/each}
			</nav>
		</div>

		<div class="mt-2 min-h-0 flex-1">
			{#key `${flow.id}-${at}`}
				<ThesisConsole {flow} {endpoints} start={at - 1} onStep={goStep} />
			{/key}
		</div>
	</main>
{/if}
