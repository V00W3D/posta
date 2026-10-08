<!--
TYPE: Functional
ROLE: Página /sistema: el proyecto explicado como lo que es, no como archivos.
RESPONSIBILITY: Orquestar mapa vivo, módulos, flujos y código con un solo filter.
-->
<script lang="ts">
	/**
	 * @component Sistema
	 * @description Prototipo del mapa del sistema: API viva + fichas + flujos + código.
	 */
	import { onMount } from 'svelte';
	import { fetchMap, fetchTree, type LiveEndpoint, type LiveEntry } from '$lib/features/system/api-viva';
	import MapView from '$lib/features/system/MapView.svelte';
	import ModulesView from '$lib/features/system/ModulesView.svelte';
	import FlowsView from '$lib/features/system/FlowsView.svelte';
	import CodeView from '$lib/features/system/CodeView.svelte';

	type View = 'mapa' | 'modulos' | 'flujos' | 'codigo';
	let view: View = $state('modulos');
	let filter = $state('');
	let tags = $state<string[]>([]);
	let byTag = $state<Record<string, LiveEndpoint[]>>({});
	let tree = $state<LiveEntry[]>([]);
	let path = $state<string | null>(null);
	let failure = $state<string | null>(null);

	// Propósito: datos vivos al entrar; si el backend dev no está, se avisa una vez.
	onMount(async () => {
		try {
			const m = await fetchMap();
			tags = m.tags;
			byTag = m.byTag;
		} catch {
			failure = 'Sin backend dev: el mapa vivo necesita :8081 corriendo.';
		}
		try {
			tree = await fetchTree();
		} catch {
			failure = 'Sin backend dev: el mapa vivo necesita :8081 corriendo.';
		}
	});

	// Propósito: totales vivos para el titular.
	const totalEndpoints = $derived(Object.values(byTag).reduce((s, l) => s + l.length, 0));
	const totalLines = $derived(tree.reduce((s, e) => s + e.lines, 0));

	// Propósito: el árbol también responde al filter global.
	const filteredTree = $derived.by(() => {
		const q = filter.trim().toLowerCase();
		if (q.length < 2) return tree;
		return tree.filter((e) => e.path.toLowerCase().includes(q)).slice(0, 400);
	});

	// Propósito: openFile un archivo salta a la view código con ese archivo.
	const openFile = (r: string): void => {
		path = r;
		view = 'codigo';
	};

	// Propósito: del endpoint a su archivo exacto vía el mapa del árbol.
	const pick = (tag: string, key: string, apiPath: string): void => {
		const hit =
			tree.find((e) => e.routes?.includes(apiPath)) ??
			tree.find((e) => e.path.includes(`/modules/${tag}/`));
		if (hit) openFile(hit.path);
	};
</script>

<svelte:head>
	<title>Sistema — Posta</title>
</svelte:head>

<main class="mx-auto max-w-5xl px-6 py-8">
	<p class="text-caption uppercase tracking-widest text-ink-400">Prototipo · solo dev local</p>
	<h1 class="font-display text-display text-ink-900 mt-1 font-bold">Posta por dentro</h1>
	<p class="mt-2 max-w-2xl text-body-lg text-ink-600">
		No archivos: el proyecto como lo que es. {totalEndpoints} endpoints, {tree.length} archivos,
		{totalLines} líneas — todo clicable hasta el código.
	</p>
	{#if failure}
		<p class="mt-3 rounded-none bg-amber-50 px-4 py-2 text-body text-amber-800">{failure}</p>
	{/if}

	<div class="mt-6 flex flex-wrap items-center gap-2">
		{#each [['modulos', 'Módulos'], ['mapa', 'Mapa API'], ['flujos', 'Flujos'], ['codigo', 'Código']] as [id, name]}
			<button
				class="rounded-none px-4 py-1.5 text-body {view === id ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-700'}"
				onclick={() => (view = id as View)}
			>
				{name}
			</button>
		{/each}
		<input
			class="ml-auto min-w-52 flex-1 rounded-none border border-ink-200 px-4 py-1.5 text-body sm:max-w-xs"
			placeholder="filtrar todo…"
			bind:value={filter}
		/>
	</div>

	{#if view === 'mapa'}
		<MapView {byTag} {tags} filter={filter} onPick={pick} />
	{:else if view === 'modulos'}
		<ModulesView {tree} onOpen={openFile} />
	{:else if view === 'flujos'}
		<FlowsView onOpen={openFile} />
	{:else}
		<CodeView tree={filteredTree} {path} onOpen={openFile} />
	{/if}
</main>
