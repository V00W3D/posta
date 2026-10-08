<!--
TYPE: Functional
ROLE: Vista Flujos: diagrama compacto + defensa por nodo + preguntas de tribunal.
RESPONSIBILITY: Tabs por flujo, SVG clicable, tarjeta qué/por qué/evidencia y Q&A.
-->
<script lang="ts">
	/**
	 * @component FlowsView
	 * @description Un diagrama por flujo; cada nodo abre su defensa y el Q&A anticipa al tribunal.
	 */
	import { FLOWS } from '$lib/features/system/data';
	import FlowDiagram from '$lib/features/system/FlowDiagram.svelte';

	type Props = { onOpen: (path: string) => void };
	let { onOpen }: Props = $props();

	let active = $state(FLOWS[0]!.id);
	let picked = $state(0);
	let openQa = $state<number | null>(0);
	// El flow elegido; al cambiar de flow se vuelve al primer nodo.
	const flow = $derived(FLOWS.find((f) => f.id === active) ?? FLOWS[0]!);
	const step = $derived(flow.steps[picked] ?? flow.steps[0]!);

	const switchFlow = (id: string): void => {
		active = id;
		picked = 0;
		openQa = 0;
	};
</script>

<div class="mt-6 flex flex-wrap gap-2">
	{#each FLOWS as f}
		<button
			class="rounded-none px-4 py-1.5 text-body {f.id === active ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
			onclick={() => switchFlow(f.id)}
		>
			{f.name}
		</button>
	{/each}
</div>

<p class="mt-4 max-w-2xl text-body-lg text-ink-700">{flow.story}</p>
<p class="mt-1 max-w-2xl font-display text-body font-bold text-ink-900">Veredicto: {flow.verdict}</p>

<div class="mt-4 max-w-3xl rounded-none border border-ink-100 bg-white p-4">
	<FlowDiagram steps={flow.steps} picked={picked} onPick={(i) => (picked = i)} />
</div>

<div class="mt-4 grid max-w-3xl gap-4 md:grid-cols-2">
	<article class="rounded-none border border-ink-900 bg-white p-4">
		<p class="text-caption uppercase tracking-widest text-ink-400">Nodo {picked + 1} · {step.part}</p>
		<p class="mt-2 font-bold text-ink-900">{step.does}</p>
		<p class="mt-2 text-body text-ink-700"><span class="font-bold">Por qué así: </span>{step.why}</p>
		{#if step.fail}
			<p class="mt-2 text-body text-red-600"><span class="font-bold">{step.fail.label}: </span>{step.fail.note}</p>
		{/if}
		<button class="mt-3 font-mono text-caption text-ink-500 underline" onclick={() => onOpen(step.file)}>
			{step.file}
		</button>
	</article>
	<div>
		<p class="text-caption uppercase tracking-widest text-ink-400">Lo que va a preguntar el tribunal</p>
		<ul class="mt-2 space-y-2">
			{#each flow.qa as item, i}
				<li class="rounded-none border border-ink-100 bg-white">
					<button class="w-full px-4 py-2 text-left font-bold text-body text-ink-900" onclick={() => (openQa = openQa === i ? null : i)}>
						{item.q}
					</button>
					{#if openQa === i}
						<p class="px-4 pb-3 text-body text-ink-700">{item.a}</p>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
</div>
