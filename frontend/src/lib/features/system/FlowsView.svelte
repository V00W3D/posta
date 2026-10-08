<!--
TYPE: Functional
ROLE: Vista Flujos: historias de punta a punta con cada paso y su evidencia.
RESPONSIBILITY: Narrar la cadena part por part y abrir el file de cada paso.
-->
<script lang="ts">
	/**
	 * @component FlowsView
	 * @description Flujos narrados con steps clicables a su file real.
	 */
	import { FLOWS, DOMAINS } from '$lib/features/system/data';

	type Props = { onOpen: (path: string) => void };
	let { onOpen }: Props = $props();

	let active = $state(FLOWS[0]!.id);
	// Propósito: el flow elegido con sus steps en orden.
	const flow = $derived(FLOWS.find((f) => f.id === active) ?? FLOWS[0]!);
</script>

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

<p class="mt-4 max-w-2xl text-body-lg text-ink-700">{flow.story}</p>

<ol class="mt-4 max-w-2xl space-y-3">
	{#each flow.steps as p, i}
		<li class="flex gap-3 rounded-none border border-ink-100 bg-white p-4">
			<span class="font-display text-title font-bold text-ink-300">{i + 1}</span>
			<div>
				<p class="font-bold text-ink-900">{p.part}</p>
				<p class="text-body text-ink-700">{p.does}</p>
				<button class="mt-1 font-mono text-caption text-white0 underline" onclick={() => onOpen(p.file)}>
					{p.file}
				</button>
			</div>
		</li>
	{/each}
</ol>

<h2 class="font-display text-title mt-8 font-bold text-ink-900">Dónde vive cada dato</h2>
<ul class="mt-3 max-w-2xl divide-y divide-ink-100 rounded-none border border-ink-100 bg-white">
	{#each DOMAINS as d}
		<li class="flex flex-wrap items-baseline gap-x-3 px-4 py-2">
			<button class="font-mono text-body text-ink-900 underline" onclick={() => onOpen(d.file)}>{d.file}</button>
			<span class="text-body text-ink-600">{d.stores}</span>
		</li>
	{/each}
</ul>
